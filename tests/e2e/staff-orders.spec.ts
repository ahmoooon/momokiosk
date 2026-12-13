import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { listOrders, placeOrder } from '../../lib/db/orders.ts';
import { getCheckoutSummary } from '../../lib/db/reservations.ts';
import { addDays, klToday } from '../../lib/time.ts';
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
import { en, loginAsStaff } from './helpers/staff.ts';

const o = en.staff.orders;
const status = en.common.status;
const LIVE = { timeout: 25_000 };
const db = () => getServiceClient();

let saved: BigBunsSnapshot;
test.beforeAll(async () => {
  saved = await saveBigBunsSettings();
  await setBigBunsHours('00:00', '23:59');
});
test.afterAll(async () => {
  await restoreBigBunsSettings(saved);
  await deleteTestOrders();
});
test.afterEach(releaseTestReservations);

/** A walk-in order through the kiosk API: Classic Beef ×2, pay now, pickup. */
async function walkIn(request: APIRequestContext): Promise<{ orderNumber: string; pickupNumber: number }> {
  const beef = await menuItemId('classic-beef');
  const res = await request.post('/api/kiosk/orders', {
    headers: { 'x-kiosk-device': testDevice(), 'idempotency-key': randomUUID() },
    data: { lines: [{ itemId: beef, quantity: 2 }], payment: 'pay_now', fulfilment: 'pickup' },
  });
  expect(res.status()).toBe(201);
  return res.json();
}

/** A checked-in test stay charges Classic Beef ×1 to the room, delivered to the room. */
async function roomOrder(): Promise<{ orderNumber: string; reservationId: string; roomNumber: string }> {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const r = await placeOrder({
    lines: [{ itemId: await menuItemId('classic-beef'), quantity: 1 }],
    payment: 'room_charge',
    fulfilment: 'room',
    reservationId: stay.id,
    deviceId: testDevice(),
    idempotencyKey: randomUUID(),
    now: new Date(),
  });
  if (!r.ok) throw new Error(`room order failed: ${r.error}`);
  const { data } = await db().from('reservations').select('rooms(number)').eq('id', stay.id).single();
  return { orderNumber: r.orderNumber, reservationId: stay.id, roomNumber: data!.rooms!.number };
}

async function openOrders(page: Page) {
  await page.goto('/staff/orders');
  await expect(page.getByRole('heading', { name: o.title, level: 1 })).toBeVisible();
}
const openCard = (page: Page, orderNumber: string) => page.getByTestId('orders-open').getByRole('article').filter({ hasText: orderNumber });
const doneCard = (page: Page, orderNumber: string) => page.getByTestId('orders-done').getByRole('article').filter({ hasText: orderNumber });

test('a new kiosk order appears without a refresh', async ({ page, request }) => {
  await loginAsStaff(page);
  await page.getByRole('navigation', { name: en.staff.tabs.label }).getByRole('link', { name: /^Orders/ }).click();
  await expect(page.getByRole('heading', { name: o.title, level: 1 })).toBeVisible();

  const placed = await walkIn(request);
  const card = openCard(page, placed.orderNumber);
  await expect(card).toBeVisible(LIVE);
  await expect(card.getByRole('heading')).toHaveText(o.pickup.replace('{number}', String(placed.pickupNumber)));
  await expect(card).toContainText(o.paid);
  await expect(card).toContainText('2 × Classic Beef');
  await expect(card).toContainText('RM 50.00');
  await expect(card.getByText(status.pending, { exact: true })).toBeVisible();
});

test('pickup order moves Start → Ready → Collected', async ({ page, request }) => {
  const placed = await walkIn(request);
  await loginAsStaff(page);
  await openOrders(page);
  const card = openCard(page, placed.orderNumber);
  // A pickup order can't skip Ready.
  await expect(card.getByRole('button', { name: o.actions.collected })).toHaveCount(0);
  await card.getByRole('button', { name: o.actions.start }).click();
  await expect(card.getByText(status.in_progress, { exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: o.actions.collected })).toHaveCount(0);
  await card.getByRole('button', { name: o.actions.ready }).click();
  await expect(card.getByText(status.ready_for_pickup, { exact: true })).toBeVisible();
  await card.getByRole('button', { name: o.actions.collected }).click();
  await expect(card).toHaveCount(0);
  await page.getByTestId('orders-done').locator('summary').click();
  await expect(doneCard(page, placed.orderNumber).getByText(status.completed, { exact: true })).toBeVisible();
});

test('room order moves Start → Delivered', async ({ page }) => {
  const placed = await roomOrder();
  await loginAsStaff(page);
  await openOrders(page);
  const card = openCard(page, placed.orderNumber);
  await expect(card.getByRole('heading')).toHaveText(o.room.replace('{number}', placed.roomNumber));
  await expect(card).toContainText(o.roomCharge);
  await card.getByRole('button', { name: o.actions.start }).click();
  await expect(card.getByText(status.in_progress, { exact: true })).toBeVisible();
  // Room orders go straight to the room: no Ready step.
  await expect(card.getByRole('button', { name: o.actions.ready })).toHaveCount(0);
  await card.getByRole('button', { name: o.actions.delivered }).click();
  await expect(card).toHaveCount(0);
  const { data } = await db().from('orders').select('status').eq('order_number', placed.orderNumber).single();
  expect(data!.status).toBe('completed');
});

test('cancel asks first and a cancelled room charge leaves the balance', async ({ page }) => {
  const placed = await roomOrder();
  expect((await getCheckoutSummary(placed.reservationId))!.balanceMyr).toBe(25);
  await loginAsStaff(page);
  await openOrders(page);
  const card = openCard(page, placed.orderNumber);

  await card.getByRole('button', { name: o.actions.cancel }).click();
  const dialog = page.getByRole('dialog', { name: o.cancelTitle });
  await expect(dialog).toContainText(placed.orderNumber);
  await dialog.getByRole('button', { name: o.keep }).click();
  await expect(dialog).toBeHidden();
  await expect(card.getByText(status.pending, { exact: true })).toBeVisible();

  await card.getByRole('button', { name: o.actions.cancel }).click();
  await dialog.getByRole('button', { name: o.cancelConfirm }).click();
  await expect(card).toHaveCount(0);
  await page.getByTestId('orders-done').locator('summary').click();
  await expect(doneCard(page, placed.orderNumber).getByText(status.cancelled, { exact: true })).toBeVisible();
  expect((await getCheckoutSummary(placed.reservationId))!.balanceMyr).toBe(0);
});

test('stale screen gets Updated elsewhere', async ({ page, request }) => {
  const placed = await walkIn(request);
  await loginAsStaff(page);
  const stale = await page.context().newPage();
  // Keep this page stale: no live updates reach it.
  await stale.routeWebSocket(/realtime/, () => {});
  await openOrders(stale);
  await openOrders(page);

  await openCard(page, placed.orderNumber).getByRole('button', { name: o.actions.start }).click();
  await expect(openCard(page, placed.orderNumber).getByText(status.in_progress, { exact: true })).toBeVisible();

  const staleCard = openCard(stale, placed.orderNumber);
  await staleCard.getByRole('button', { name: o.actions.start }).click();
  await expect(stale.getByRole('status').filter({ hasText: en.errors.conflict })).toBeVisible();
  await expect(staleCard.getByText(status.in_progress, { exact: true })).toBeVisible();
});

test('the list keeps open orders from earlier days and only today’s finished ones', async ({ request }) => {
  const [oldOpen, oldDone, todayDone] = [await walkIn(request), await walkIn(request), await walkIn(request)];
  const yesterday = new Date(Date.now() - 86_400_000).toISOString();
  await db().from('orders').update({ created_at: yesterday }).eq('order_number', oldOpen.orderNumber);
  await db().from('orders').update({ created_at: yesterday, status: 'completed' }).eq('order_number', oldDone.orderNumber);
  await db().from('orders').update({ status: 'cancelled' }).eq('order_number', todayDone.orderNumber);

  const listed = (await listOrders(klToday())).map((x) => x.orderNumber);
  expect(listed).toContain(oldOpen.orderNumber);
  expect(listed).not.toContain(oldDone.orderNumber);
  expect(listed).toContain(todayDone.orderNumber);
  // And nothing from tomorrow's window.
  expect((await listOrders(addDays(klToday(), 1))).map((x) => x.orderNumber)).not.toContain(todayDone.orderNumber);
});
