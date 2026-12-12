import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';
import { en } from './helpers/staff.ts';

test.afterEach(releaseTestReservations);

const ri = en.kiosk.roomInfo;

async function stayInfo(id: string): Promise<{ roomNumber: string; roomToken: string }> {
  const { data, error } = await getServiceClient().from('reservations').select('room_token, rooms(number)').eq('id', id).single();
  if (error || !data.room_token || !data.rooms) throw new Error('stay not checked in');
  return { roomNumber: data.rooms.number, roomToken: data.room_token };
}

async function openRoomInfo(page: Page) {
  await page.goto('/kiosk');
  await page.locator('[data-hydrated="true"]').waitFor();
  await page.getByRole('link', { name: new RegExp(en.kiosk.home.tiles.room) }).click();
  await expect(page.getByRole('heading', { name: ri.title, level: 1 })).toBeVisible();
}

async function verifyManually(page: Page, stay: { email: string; bookingId: string }) {
  await page.getByLabel(en.kiosk.verify.email).fill(stay.email);
  await page.getByLabel(en.kiosk.verify.bookingId).fill(stay.bookingId);
  await page.getByRole('button', { name: en.kiosk.verify.submit }).click();
}

test('asks for a scan, then shows the room number and the room-page QR; Done ends the session', async ({ page }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const { roomNumber, roomToken } = await stayInfo(stay.id);
  await openRoomInfo(page);
  await expect(page.getByRole('heading', { name: ri.verifyTitle })).toBeVisible();
  await verifyManually(page, stay);

  await expect(page.getByText(ri.roomLabel.replace('{room}', roomNumber), { exact: true })).toBeVisible();
  await expect(page.getByTestId('room-block')).toHaveCSS('background-color', 'rgb(251, 206, 129)');
  const qr = page.getByRole('img', { name: en.kiosk.checkin.roomLinkLabel });
  await expect(qr).toBeVisible();
  await expect(qr).toHaveAttribute('data-qr-payload', new RegExp(`/room/${roomToken}$`));
  await expect(page.getByText(ri.qrHint)).toBeVisible();

  const signedOut = page.waitForResponse((res) => res.url().endsWith('/api/kiosk/session') && res.request().method() === 'DELETE');
  await page.getByRole('button', { name: ri.done }).click();
  await signedOut;
  await expect(page).toHaveURL(/\/kiosk$/);
  expect(await (await page.request.get('/api/kiosk/session')).json()).toEqual({ verified: false });
});

test('a guest verified earlier in the visit goes straight to the room details', async ({ page }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const { roomNumber } = await stayInfo(stay.id);
  const lookup = await page.request.post('/api/kiosk/lookup', {
    data: { purpose: 'instay', method: 'manual', email: stay.email, bookingId: stay.bookingId },
    headers: { 'x-kiosk-device': randomUUID() },
  });
  expect(lookup.ok()).toBe(true);
  const session = await (await page.request.get('/api/kiosk/session')).json();
  expect(session.roomUrl).toMatch(/\/room\/[0-9a-f]{32}$/);

  await openRoomInfo(page);
  await expect(page.getByText(ri.roomLabel.replace('{room}', roomNumber), { exact: true })).toBeVisible();
  await expect(page.getByLabel(en.kiosk.verify.email)).toHaveCount(0);
});

test('a booking that is not checked in is told so', async ({ page }) => {
  const stay = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 2 });
  await openRoomInfo(page);
  await verifyManually(page, stay);
  await expect(page.getByRole('alert').filter({ hasText: en.errors.not_checked_in })).toBeVisible();
});
