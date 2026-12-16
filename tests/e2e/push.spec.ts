import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';

// Web push (M9 spec goal 3). Subscriptions are saved through the API; the test
// server (NOTIFY_FAKE=1) logs the "notifications are on" push as "fake".

test.describe.configure({ mode: 'default' });

const en = JSON.parse(readFileSync('messages/en.json', 'utf8'));
const db = () => getServiceClient();
const sub = (n: string) => ({ endpoint: `https://push.example.test/e2e/${n}`, keys: { p256dh: 'BPe2e-key', auth: 'e2e-auth' } });
// Playwright's WebKit sends a desktop Mac user agent; iPadOS Safari in mobile mode sends this.
const IPAD_UA = 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

async function checkedInStay() {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
  const { data } = await db().from('reservations').select('room_token').eq('id', r.id).single();
  return { ...r, roomToken: data!.room_token! };
}

test.afterAll(async () => {
  await db().from('notification_log').delete().eq('trigger', 'push_on').eq('status', 'fake');
  await releaseTestReservations();
});

test('the kiosk and each room page link their own app manifest', async ({ page, request }) => {
  await page.goto('/kiosk');
  const kioskHref = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(kioskHref).toBe('/kiosk.webmanifest');
  expect((await (await request.get(kioskHref!)).json()).start_url).toBe('/kiosk');

  // A fresh tab: the kiosk page's own client navigation can interrupt a second goto.
  const s = await checkedInStay();
  const room = await page.context().newPage();
  await room.goto(`/room/${s.roomToken}`);
  await expect(room.locator('link[rel="manifest"]')).toHaveCount(1);
  const roomHref = await room.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(roomHref!)).json();
  expect(manifest.start_url).toBe(`/room/${s.roomToken}`);
  expect(manifest.display).toBe('standalone');
  expect((await request.get('/room/not-a-token/manifest.webmanifest')).status()).toBe(404);
});

test.describe('iPad Safari', () => {
  test.use({ userAgent: IPAD_UA });

  test('on an iPad in Safari (not from the Home Screen) the room page explains Add to Home Screen first', async ({ page }) => {
    const s = await checkedInStay();
    await page.goto(`/room/${s.roomToken}`);
    await expect(page.getByText(en.room.notify.iosTitle)).toBeVisible();
    await expect(page.getByText(en.room.notify.ios2)).toBeVisible();
    await expect(page.getByRole('button', { name: en.room.notify.pushButton })).toHaveCount(0);
  });
});

test('a subscription is saved for the room token’s stay, sends one "notifications are on" push, and can be removed', async ({ request }) => {
  const s = await checkedInStay();
  const res = await request.post('/api/room/push', { data: { roomToken: s.roomToken, subscription: sub(s.id) } });
  expect(res.status()).toBe(201);
  const { data } = await db().from('push_subscriptions').select('reservation_id, endpoint').eq('reservation_id', s.id);
  expect(data).toEqual([{ reservation_id: s.id, endpoint: sub(s.id).endpoint }]);
  await expect
    .poll(async () => (await db().from('notification_log').select('id').eq('reservation_id', s.id).eq('trigger', 'push_on').eq('status', 'fake')).data?.length)
    .toBe(1);

  const del = await request.delete('/api/room/push', { data: { roomToken: s.roomToken, endpoint: sub(s.id).endpoint } });
  expect(del.status()).toBe(200);
  expect((await db().from('push_subscriptions').select('id').eq('reservation_id', s.id)).data).toEqual([]);
});

test('the push API refuses bad input and unknown rooms', async ({ request }) => {
  expect((await request.post('/api/room/push', { data: { roomToken: 'abc', subscription: sub('x') } })).status()).toBe(400);
  expect((await request.post('/api/room/push', { data: { roomToken: '0'.repeat(32), subscription: sub('y') } })).status()).toBe(404);
  const s = await checkedInStay();
  expect((await request.post('/api/room/push', { data: { roomToken: s.roomToken, subscription: { endpoint: 'http://insecure.test/x', keys: { p256dh: 'k', auth: 'a' } } } })).status()).toBe(400);
});

test('the room service worker is served and only handles push and notification taps', async ({ request }) => {
  const res = await request.get('/room-sw.js');
  expect(res.status()).toBe(200);
  const js = await res.text();
  expect(js).toContain("addEventListener('push'");
  expect(js).toContain("addEventListener('notificationclick'");
  expect(js).not.toContain("addEventListener('fetch'");
});
