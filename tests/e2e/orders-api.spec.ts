import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { getCheckoutSummary } from '../../lib/db/reservations.ts';
import {
  createTestReservation,
  deleteTestOrders,
  menuItemId,
  ordersFor,
  releaseTestReservations,
  restoreBigBunsSettings,
  saveBigBunsSettings,
  setBigBunsHours,
  setMenuItemAvailable,
  testDevice,
  type BigBunsSnapshot,
} from './helpers/db.ts';

let saved: BigBunsSnapshot;
test.beforeAll(async () => {
  saved = await saveBigBunsSettings();
  await setBigBunsHours('00:00', '23:59');
});
test.afterAll(async () => {
  await restoreBigBunsSettings(saved);
  await setMenuItemAvailable('fries', true);
  await deleteTestOrders();
});
test.afterEach(releaseTestReservations);

type Line = { itemId: string; quantity: number; unitPrice?: number };
type Body = { lines: Line[]; payment: string; fulfilment: string };

function order(request: APIRequestContext, device: string, body: Body, key: string = randomUUID()) {
  return request.post('/api/kiosk/orders', { headers: { 'x-kiosk-device': device, 'idempotency-key': key }, data: body });
}
const walkIn = (lines: Line[]): Body => ({ lines, payment: 'pay_now', fulfilment: 'pickup' });

async function verify(request: APIRequestContext, qrToken: string) {
  const res = await request.post('/api/kiosk/lookup', {
    headers: { 'x-kiosk-device': randomUUID() },
    data: { purpose: 'instay', method: 'qr', token: qrToken },
  });
  expect(res.status()).toBe(200);
}

test('walk-in pay-now pickup gets consecutive pickup numbers', async ({ request }) => {
  const beef = await menuItemId('classic-beef');
  const device = testDevice();
  const a = await order(request, device, walkIn([{ itemId: beef, quantity: 1 }]));
  const b = await order(request, device, walkIn([{ itemId: beef, quantity: 1 }]));
  expect(a.status()).toBe(201);
  expect(b.status()).toBe(201);
  const [x, y] = [await a.json(), await b.json()];
  expect(x.orderNumber).toMatch(/^MOMO-ORD-[0-9A-F]{8}$/);
  expect(y.pickupNumber).toBe(x.pickupNumber + 1);
  expect(x.roomNumber).toBeNull();
  const rows = await ordersFor({ deviceId: device });
  expect(rows.map((r) => [r.payment, r.fulfilment, r.status, r.paid_at !== null])).toEqual([
    ['pay_now', 'pickup', 'pending', true],
    ['pay_now', 'pickup', 'pending', true],
  ]);
});

test('pickup numbers are unique under parallel orders', async ({ request }) => {
  const beef = await menuItemId('classic-beef');
  const results = await Promise.all(
    Array.from({ length: 5 }, () => order(request, testDevice(), walkIn([{ itemId: beef, quantity: 1 }]))),
  );
  const numbers = await Promise.all(results.map(async (r) => (expect(r.status()).toBe(201), (await r.json()).pickupNumber as number)));
  const sorted = [...numbers].sort((p, q) => p - q);
  expect(new Set(numbers).size).toBe(5);
  expect(sorted.at(-1)! - sorted[0]).toBe(4);
});

test('prices come from the database', async ({ request }) => {
  const device = testDevice();
  const res = await order(request, device, walkIn([{ itemId: await menuItemId('classic-beef'), quantity: 2, unitPrice: 0.01 }]));
  expect(res.status()).toBe(201);
  expect((await res.json()).totalMyr).toBe(50);
  const [row] = await ordersFor({ deviceId: device });
  expect(row.order_items).toEqual([{ name_snapshot: 'Classic Beef', unit_price_myr: 25, quantity: 2 }]);
});

test('counter-only items are refused', async ({ request }) => {
  const device = testDevice();
  const res = await order(request, device, walkIn([{ itemId: await menuItemId('tiger'), quantity: 1 }]));
  expect(res.status()).toBe(409);
  expect(await res.json()).toEqual({ error: 'counter_only' });
  expect(await ordersFor({ deviceId: device })).toHaveLength(0);
});

test('sold-out items are refused with their ids', async ({ request }) => {
  const fries = await menuItemId('fries');
  await setMenuItemAvailable('fries', false);
  try {
    const device = testDevice();
    const res = await order(request, device, walkIn([{ itemId: fries, quantity: 1 }, { itemId: await menuItemId('cola'), quantity: 1 }]));
    expect(res.status()).toBe(409);
    expect(await res.json()).toEqual({ error: 'unavailable', unavailableIds: [fries] });
    expect(await ordersFor({ deviceId: device })).toHaveLength(0);
  } finally {
    await setMenuItemAvailable('fries', true);
  }
});

test('closed hours refuse orders', async ({ request }) => {
  await setBigBunsHours('03:00', '03:01');
  try {
    const res = await order(request, testDevice(), walkIn([{ itemId: await menuItemId('cola'), quantity: 1 }]));
    expect(res.status()).toBe(409);
    expect(await res.json()).toEqual({ error: 'closed', opensAt: '03:00' });
  } finally {
    await setBigBunsHours('00:00', '23:59');
  }
});

test('bad baskets are refused', async ({ request }) => {
  const beef = await menuItemId('classic-beef');
  for (const lines of [[], [{ itemId: beef, quantity: 11 }], [{ itemId: beef, quantity: 0 }], [{ itemId: 'nope', quantity: 1 }]]) {
    const res = await order(request, testDevice(), walkIn(lines));
    expect(res.status(), JSON.stringify(lines)).toBe(400);
  }
  const unknown = await order(request, testDevice(), walkIn([{ itemId: randomUUID(), quantity: 1 }]));
  expect(unknown.status()).toBe(409);
  expect((await unknown.json()).error).toBe('unavailable');
});

test('walk-ins cannot charge a room or ask for room delivery', async ({ request }) => {
  const cola = await menuItemId('cola');
  for (const [payment, fulfilment] of [['room_charge', 'pickup'], ['pay_now', 'room'], ['room_charge', 'room']]) {
    const res = await order(request, testDevice(), { lines: [{ itemId: cola, quantity: 1 }], payment, fulfilment });
    expect(res.status()).toBe(401);
    expect(await res.json()).toEqual({ error: 'not_verified' });
  }
});

test('a verified guest charges the room and it is in the check-out balance', async ({ request }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
  await verify(request, stay.qrToken);
  const res = await order(request, testDevice(), {
    lines: [{ itemId: await menuItemId('classic-beef'), quantity: 1 }, { itemId: await menuItemId('fries'), quantity: 2 }],
    payment: 'room_charge',
    fulfilment: 'room',
  });
  expect(res.status()).toBe(201);
  const body = await res.json();
  expect(body.pickupNumber).toBeNull();
  expect(body.roomNumber).toMatch(/^\d+$/);
  expect(body.totalMyr).toBe(45);
  const summary = await getCheckoutSummary(stay.id);
  expect(summary!.balanceMyr).toBe(45);
  expect(summary!.lines).toEqual([
    { name: 'Classic Beef', amountMyr: 25 },
    { name: 'Fries', amountMyr: 20 },
  ]);
});

test('a verified guest can pay now and pick up; it is not added to the balance', async ({ request }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
  await verify(request, stay.qrToken);
  const res = await order(request, testDevice(), walkIn([{ itemId: await menuItemId('cola'), quantity: 1 }]));
  expect(res.status()).toBe(201);
  expect((await res.json()).pickupNumber).toEqual(expect.any(Number));
  expect(await ordersFor({ reservationId: stay.id })).toHaveLength(1);
  expect((await getCheckoutSummary(stay.id))!.balanceMyr).toBe(0);
});

test('charge to room after check-out elsewhere is refused', async ({ request }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
  await verify(request, stay.qrToken);
  const db = getServiceClient();
  await db.from('reservations').update({ status: 'checked_out', checked_out_at: new Date().toISOString() }).eq('id', stay.id);
  const res = await order(request, testDevice(), {
    lines: [{ itemId: await menuItemId('cola'), quantity: 1 }],
    payment: 'room_charge',
    fulfilment: 'room',
  });
  expect(res.status()).toBe(409);
  expect(await res.json()).toEqual({ error: 'not_checked_in' });
  expect(await ordersFor({ reservationId: stay.id })).toHaveLength(0);
});

test('a repeated idempotency key returns the same order', async ({ request }) => {
  const device = testDevice();
  const key = randomUUID();
  const body = walkIn([{ itemId: await menuItemId('latte'), quantity: 1 }]);
  const [a, b] = await Promise.all([order(request, device, body, key), order(request, device, body, key)]);
  const [x, y] = [await a.json(), await b.json()];
  expect(x.orderNumber).toBe(y.orderNumber);
  expect(await ordersFor({ deviceId: device })).toHaveLength(1);
});

test('requests need a device and an idempotency key', async ({ request }) => {
  const body = walkIn([{ itemId: await menuItemId('latte'), quantity: 1 }]);
  expect((await request.post('/api/kiosk/orders', { headers: { 'idempotency-key': randomUUID() }, data: body })).status()).toBe(400);
  expect((await request.post('/api/kiosk/orders', { headers: { 'x-kiosk-device': testDevice() }, data: body })).status()).toBe(400);
});

test('more than 10 orders in 10 minutes from one kiosk are refused', async ({ request }) => {
  const device = testDevice();
  for (let i = 0; i < 10; i++) expect((await order(request, device, walkIn([]))).status()).toBe(400);
  const res = await order(request, device, walkIn([{ itemId: await menuItemId('latte'), quantity: 1 }]));
  expect(res.status()).toBe(429);
  expect((await res.json()).error).toBe('rate_limited');
  expect(await ordersFor({ deviceId: device })).toHaveLength(0);
});

test.describe('staff order transitions', () => {
  test('are compare-and-set and follow the pickup and room flows', async ({ request }) => {
    const login = await request.post('/api/staff/login', { data: { password: process.env.STAFF_PASSWORD ?? '' } });
    expect(login.status()).toBe(200);
    const device = testDevice();
    expect((await order(request, device, walkIn([{ itemId: await menuItemId('latte'), quantity: 1 }]))).status()).toBe(201);
    const [row] = await ordersFor({ deviceId: device });
    const move = (from: string, to: string) => request.patch(`/api/staff/orders/${row.id}`, { data: { from, to } });

    expect((await move('pending', 'in_progress')).status()).toBe(200);
    expect((await move('pending', 'in_progress')).status()).toBe(409); // stale screen
    expect((await move('in_progress', 'completed')).status()).toBe(400); // pickup must be ready first
    expect((await move('in_progress', 'ready_for_pickup')).status()).toBe(200);
    expect((await move('ready_for_pickup', 'completed')).status()).toBe(200);
    expect((await ordersFor({ deviceId: device }))[0].status).toBe('completed');
    expect((await request.patch(`/api/staff/orders/${randomUUID()}`, { data: { from: 'pending', to: 'in_progress' } })).status()).toBe(404);
  });

  test('a cancelled room charge leaves the balance', async ({ request }) => {
    const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
    await verify(request, stay.qrToken);
    const res = await order(request, testDevice(), { lines: [{ itemId: await menuItemId('mocha'), quantity: 1 }], payment: 'room_charge', fulfilment: 'room' });
    expect(res.status()).toBe(201);
    const [row] = await ordersFor({ reservationId: stay.id });
    await request.post('/api/staff/login', { data: { password: process.env.STAFF_PASSWORD ?? '' } });
    expect((await request.patch(`/api/staff/orders/${row.id}`, { data: { from: 'pending', to: 'ready_for_pickup' } })).status()).toBe(400);
    expect((await request.patch(`/api/staff/orders/${row.id}`, { data: { from: 'pending', to: 'cancelled' } })).status()).toBe(200);
    expect((await getCheckoutSummary(stay.id))!.balanceMyr).toBe(0);
  });

  test('need a staff session', async ({ request }) => {
    expect((await request.patch(`/api/staff/orders/${randomUUID()}`, { data: { from: 'pending', to: 'in_progress' } })).status()).toBe(401);
    expect((await request.post('/api/staff/menu', { data: {} })).status()).toBe(401);
    expect((await request.patch(`/api/staff/menu/${randomUUID()}`, { data: { available: false } })).status()).toBe(401);
    expect((await request.delete(`/api/staff/menu/${randomUUID()}`)).status()).toBe(401);
    expect((await request.put('/api/staff/big-buns', { data: {} })).status()).toBe(401);
  });
});

test('staff menu and settings APIs validate and save', async ({ request }) => {
  await request.post('/api/staff/login', { data: { password: process.env.STAFF_PASSWORD ?? '' } });
  const item = { category: 'sides', name: '[e2e] api item', description: '', priceMyr: 9.5, vegetarian: true, counterOnly: false, photoUrl: null };
  const created = await request.post('/api/staff/menu', { data: item });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  expect((await request.post('/api/staff/menu', { data: { ...item, priceMyr: 1.234 } })).status()).toBe(400);
  expect((await request.patch(`/api/staff/menu/${id}`, { data: { available: false } })).status()).toBe(200);
  expect((await request.patch(`/api/staff/menu/${id}`, { data: { ...item, priceMyr: 11 } })).status()).toBe(200);
  const db = getServiceClient();
  const row = await db.from('menu_items').select('price_myr, available, dietary').eq('id', id).single();
  expect(row.data).toEqual({ price_myr: 11, available: false, dietary: ['vegetarian'] });
  expect((await request.delete(`/api/staff/menu/${id}`)).status()).toBe(200);
  expect((await db.from('menu_items').select('id').eq('id', id)).data).toEqual([]);

  const before = await saveBigBunsSettings();
  try {
    expect((await request.put('/api/staff/big-buns', { data: { opensAt: '12:00', closesAt: '11:00', promo: '' } })).status()).toBe(400);
    expect((await request.put('/api/staff/big-buns', { data: { opensAt: '11:00', closesAt: '21:00', promo: 'Test promo' } })).status()).toBe(200);
    expect(await saveBigBunsSettings()).toEqual({ opens_at: '11:00:00', closes_at: '21:00:00', promo: 'Test promo' });
  } finally {
    await restoreBigBunsSettings(before);
  }
});
