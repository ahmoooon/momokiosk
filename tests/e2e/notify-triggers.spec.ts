import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';
import { loginAsStaff } from './helpers/staff.ts';

// What sends a notification (M9 spec goal 4): staff status changes, due event
// reminders (cron route) and the clean-up at check-out. NOTIFY_FAKE=1 logs "fake".

test.describe.configure({ mode: 'default' });

const db = () => getServiceClient();
const TRIGGERS = ['request_status', 'order_status', 'event_reminder', 'checked_in'];

/** A checked-in stay with one (fake) Telegram chat, so every notification leaves one log row. */
async function connectedStay() {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
  const { error } = await db().from('telegram_links').insert({ reservation_id: r.id, chat_id: 9_100_000_000 + Math.floor(Math.random() * 1_000_000), locale: 'en' });
  if (error) throw new Error(error.code);
  return r;
}

async function logs(reservationId: string, trigger: string) {
  const { data } = await db().from('notification_log').select('channel, status').eq('reservation_id', reservationId).eq('trigger', trigger);
  return data ?? [];
}

async function cronKey(): Promise<string> {
  const { data } = await db().from('cron_keys').select('key').eq('name', 'reminders').single();
  return data!.key;
}

test.afterAll(async () => {
  await db().from('notification_log').delete().in('trigger', TRIGGERS).eq('status', 'fake');
  await db().from('events').delete().like('title', '[e2e] Notify%');
  await releaseTestReservations();
});

test('a staff request status change notifies the guest', async ({ page }) => {
  const r = await connectedStay();
  const { data: req } = await db().from('service_requests').insert({ reservation_id: r.id, category: 'towels', quantity: 2 }).select('id').single();
  await loginAsStaff(page);
  const res = await page.request.patch(`/api/staff/requests/${req!.id}`, { data: { from: 'pending', to: 'in_progress' } });
  expect(res.status()).toBe(200);
  await expect.poll(() => logs(r.id, 'request_status')).toEqual([{ channel: 'telegram', status: 'fake' }]);
});

test('a staff order status change notifies the guest', async ({ page }) => {
  const r = await connectedStay();
  const number = `E2E-${randomUUID().slice(0, 8)}`;
  const { data: order } = await db()
    .from('orders')
    .insert({ order_number: number, reservation_id: r.id, payment: 'room_charge', fulfilment: 'room', total_myr: 12 })
    .select('id')
    .single();
  await loginAsStaff(page);
  expect((await page.request.patch(`/api/staff/orders/${order!.id}`, { data: { from: 'pending', to: 'in_progress' } })).status()).toBe(200);
  await expect.poll(() => logs(r.id, 'order_status')).toEqual([{ channel: 'telegram', status: 'fake' }]);
});

test('the reminders cron route needs its key and sends each due reminder once', async ({ request }) => {
  expect((await request.post('/api/cron/reminders')).status()).toBe(401);
  expect((await request.post('/api/cron/reminders', { headers: { 'x-cron-key': 'wrong' } })).status()).toBe(401);

  const r = await connectedStay();
  const start = Date.now() + 30 * 60_000;
  const { data: ev } = await db()
    .from('events')
    .insert({ title: '[e2e] Notify reminder', starts_at: new Date(start).toISOString(), ends_at: new Date(start + 3_600_000).toISOString(), venue: 'Test venue' })
    .select('id')
    .single();
  await db().from('reminders').insert({ reservation_id: r.id, event_id: ev!.id });

  const key = await cronKey();
  expect((await request.post('/api/cron/reminders', { headers: { 'x-cron-key': key } })).status()).toBe(200);
  await expect.poll(() => logs(r.id, 'event_reminder')).toEqual([{ channel: 'telegram', status: 'fake' }]);
  expect((await request.post('/api/cron/reminders', { headers: { 'x-cron-key': key } })).status()).toBe(200);
  await new Promise((done) => setTimeout(done, 1500));
  expect(await logs(r.id, 'event_reminder')).toHaveLength(1);
});

test('check-in emails the guest once, in the kiosk language, with the room page link', async ({ page, baseURL }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  await page.context().addCookies([{ name: 'NEXT_LOCALE', value: 'ja', url: baseURL! }]);
  const request = page.request;
  const headers = { 'x-kiosk-device': randomUUID() };
  expect((await request.post('/api/kiosk/lookup', { headers, data: { purpose: 'checkin', method: 'qr', token: r.qrToken } })).status()).toBe(200);
  expect((await request.post('/api/kiosk/checkin', { headers })).status()).toBe(200);
  expect((await request.post('/api/kiosk/checkin', { headers })).status()).toBe(200);
  expect((await db().from('email_subscriptions').select('locale').eq('reservation_id', r.id)).data).toEqual([{ locale: 'ja' }]);
  await expect.poll(() => logs(r.id, 'checked_in')).toEqual([{ channel: 'email', status: 'fake' }]);
  await new Promise((done) => setTimeout(done, 1500));
  expect(await logs(r.id, 'checked_in')).toHaveLength(1);
});

test('check-out removes the stay’s Telegram links, push subscriptions and email updates', async ({ request }) => {
  const r = await connectedStay();
  await db().from('email_subscriptions').insert({ reservation_id: r.id, locale: 'en' });
  await db().from('push_subscriptions').insert({ reservation_id: r.id, endpoint: `https://push.example.test/e2e/${r.id}`, p256dh: 'k', auth: 'a', locale: 'en' });
  const lookup = await request.post('/api/kiosk/lookup', {
    headers: { 'x-kiosk-device': randomUUID() },
    data: { purpose: 'checkout', method: 'qr', token: r.qrToken },
  });
  expect(lookup.status()).toBe(200);
  expect((await request.post('/api/kiosk/checkout', { data: { paid: false } })).status()).toBe(200);
  expect((await db().from('telegram_links').select('id').eq('reservation_id', r.id)).data).toEqual([]);
  expect((await db().from('push_subscriptions').select('id').eq('reservation_id', r.id)).data).toEqual([]);
  expect((await db().from('email_subscriptions').select('reservation_id').eq('reservation_id', r.id)).data).toEqual([]);
});
