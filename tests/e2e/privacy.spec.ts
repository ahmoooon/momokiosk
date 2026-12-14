import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Browser } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import {
  createTestReservation,
  deleteTestOrders,
  menuItemId,
  releaseTestReservations,
  restoreBigBunsSettings,
  saveBigBunsSettings,
  setBigBunsHours,
  testDevice,
  type BigBunsSnapshot,
} from './helpers/db.ts';

// Room A's session can never read or write room B's data (M8 spec goal 4).
// Everything a guest does is tied to the stay in the server-side session; extra
// fields in a request body are ignored.

test.describe.configure({ mode: 'default' });

type Stay = { id: string; bookingId: string; email: string; name: string; room: string; token: string };
const db = () => getServiceClient();
let saved: BigBunsSnapshot;
let eventId = '';

async function stay(name: string): Promise<Stay> {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
  await db().from('reservations').update({ guest_name: name }).eq('id', r.id);
  const { data, error } = await db().from('reservations').select('room_token, rooms(number)').eq('id', r.id).single();
  if (error || !data.room_token) throw new Error('no room token');
  const room = (data.rooms as { number: string } | null)?.number ?? '';
  return { ...r, name, room, token: data.room_token };
}

/** A kiosk (its own cookie jar) signed in as `s`. */
async function kioskFor(browser: Browser, s: Stay, purpose = 'instay'): Promise<APIRequestContext> {
  const ctx = await browser.newContext({ baseURL: 'http://localhost:3000' });
  const res = await ctx.request.post('/api/kiosk/lookup', {
    headers: { 'x-kiosk-device': testDevice() },
    data: { purpose, method: 'manual', email: s.email, bookingId: s.bookingId },
  });
  expect(res.status(), 'sign-in').toBe(200);
  return ctx.request;
}

const leaks = (text: string, s: Stay) => [s.name, s.bookingId, s.token, s.email].filter((v) => v && text.includes(v));

test.beforeAll(async () => {
  saved = await saveBigBunsSettings();
  await setBigBunsHours('00:00', '23:59');
  const start = Date.now() + 3 * 60 * 60_000;
  const { data, error } = await db()
    .from('events')
    .insert({ title: '[e2e] Privacy talk', description: 'A test event.', venue: 'Rooftop', starts_at: new Date(start).toISOString(), ends_at: new Date(start + 3_600_000).toISOString() })
    .select('id')
    .single();
  if (error) throw new Error(error.code);
  eventId = data.id;
});
test.afterAll(async () => {
  await restoreBigBunsSettings(saved);
  await db().from('reminders').delete().eq('event_id', eventId);
  await db().from('translations_cache').delete().eq('source_table', 'events').eq('source_id', eventId);
  await db().from('events').delete().eq('id', eventId);
  await deleteTestOrders();
  await releaseTestReservations();
});

test('room A sees only room A, and cannot point a request, reminder or order at room B', async ({ browser }) => {
  const a = await stay('Arthur Privacy');
  const b = await stay('Bianca Privacy');
  const kioskA = await kioskFor(browser, a);

  const session = await (await kioskA.get('/api/kiosk/session')).json();
  expect(session).toMatchObject({ verified: true, firstName: 'Arthur', roomNumber: a.room });
  expect(session.roomUrl).toContain(a.token);
  expect(leaks(JSON.stringify(session), b)).toEqual([]);

  const sneaky = { reservationId: b.id, reservation_id: b.id, roomNumber: b.room, bookingId: b.bookingId };
  const req = await kioskA.post('/api/kiosk/requests', {
    headers: { 'idempotency-key': randomUUID() },
    data: { category: 'towels', quantity: 2, ...sneaky },
  });
  expect(req.status()).toBe(201);
  expect(leaks(JSON.stringify(await req.json()), b)).toEqual([]);

  const rem = await kioskA.post('/api/kiosk/reminders', { data: { eventId, ...sneaky } });
  expect(rem.ok()).toBe(true);

  const ord = await kioskA.post('/api/kiosk/orders', {
    headers: { 'x-kiosk-device': testDevice(), 'idempotency-key': randomUUID() },
    data: { lines: [{ itemId: await menuItemId('classic-beef'), quantity: 1 }], payment: 'room_charge', fulfilment: 'room', ...sneaky },
  });
  expect(ord.status()).toBe(201);
  expect(leaks(JSON.stringify(await ord.json()), b)).toEqual([]);

  const count = async (table: 'service_requests' | 'reminders' | 'orders', id: string) =>
    (await db().from(table).select('id', { count: 'exact', head: true }).eq('reservation_id', id)).count;
  expect([await count('service_requests', a.id), await count('reminders', a.id), await count('orders', a.id)]).toEqual([1, 1, 1]);
  expect([await count('service_requests', b.id), await count('reminders', b.id), await count('orders', b.id)]).toEqual([0, 0, 0]);

  // A's room page holds A's things and nothing of B's.
  const inbox = await (await kioskA.get(`/room/${a.token}`)).text();
  expect(inbox).toContain('Arthur');
  expect(leaks(inbox, b)).toEqual([]);
  // The detector does find B on B's own page, so the empty results above mean something.
  expect(leaks(await (await kioskA.get(`/room/${b.token}`)).text(), b).length).toBeGreaterThan(0);
  // And the kiosk's room screen data for A never mentions B.
  const roomScreen = await (await kioskA.get('/kiosk/room')).text();
  expect(leaks(roomScreen, b)).toEqual([]);
});

test('a room page opens only with its exact token', async ({ request }) => {
  const a = await stay('Arthur Token');
  expect((await request.get(`/room/${a.token}`)).status()).toBe(200);
  expect((await request.get(`/room/${randomUUID().replace(/-/g, '')}`)).status()).toBe(404);
  expect((await request.get('/room/abc')).status()).toBe(404);
  expect((await request.get(`/room/${a.token.slice(0, -1)}0`)).status()).toBe(404);
});

test('a stay checked out elsewhere stops working on the kiosk at once', async ({ browser }) => {
  const b = await stay('Bianca Leaving');
  const kioskB = await kioskFor(browser, b);
  expect((await (await kioskB.get('/api/kiosk/session')).json()).verified).toBe(true);

  await db().from('reservations').update({ status: 'checked_out', checked_out_at: new Date().toISOString() }).eq('id', b.id);

  expect((await (await kioskB.get('/api/kiosk/session')).json()).verified).toBe(false);
  const req = await kioskB.post('/api/kiosk/requests', { headers: { 'idempotency-key': randomUUID() }, data: { category: 'towels', quantity: 1 } });
  expect(req.status()).toBe(401);
  expect((await kioskB.post('/api/kiosk/reminders', { data: { eventId } })).status()).toBe(401);
});

test('without a session the kiosk APIs refuse', async ({ request }) => {
  expect((await (await request.get('/api/kiosk/session')).json()).verified).toBe(false);
  expect((await request.post('/api/kiosk/requests', { headers: { 'idempotency-key': randomUUID() }, data: { category: 'towels', quantity: 1 } })).status()).toBe(401);
  expect((await request.post('/api/kiosk/reminders', { data: { eventId } })).status()).toBe(401);
  expect((await request.get('/api/kiosk/checkout')).status()).toBe(401);
  const order = await request.post('/api/kiosk/orders', {
    headers: { 'x-kiosk-device': testDevice(), 'idempotency-key': randomUUID() },
    data: { lines: [{ itemId: await menuItemId('classic-beef'), quantity: 1 }], payment: 'room_charge', fulfilment: 'room' },
  });
  expect(order.status()).toBe(401);
});

test('a checkout session for room A cannot read room B’s bill', async ({ browser }) => {
  const a = await stay('Arthur Bill');
  const b = await stay('Bianca Bill');
  const kioskA = await kioskFor(browser, a, 'checkout');
  const bill = await kioskA.get('/api/kiosk/checkout');
  expect(bill.status()).toBe(200);
  const text = JSON.stringify(await bill.json());
  expect(text).toContain(a.bookingId);
  expect(leaks(text, b)).toEqual([]);
});
