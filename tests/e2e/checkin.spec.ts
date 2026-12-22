import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { createTestReservation, getReservationStatus, revokeAllSessionsFor, releaseTestReservations } from './helpers/db.ts';

test.afterEach(releaseTestReservations);

const en = JSON.parse(readFileSync('messages/en.json', 'utf8'));
const ar = JSON.parse(readFileSync('messages/ar.json', 'utf8'));
const v = en.kiosk.verify;
const k = en.kiosk.keycard;
const c = en.kiosk.checkin;

async function openCheckIn(page: Page) {
  await page.goto('/kiosk/check-in');
  await page.locator('[data-hydrated="true"]').waitFor();
}

/** `m` is the message file for the language on screen (English unless a test sets the cookie). */
async function manualLookup(page: Page, email: string, bookingId: string, m = en) {
  await page.getByLabel(m.kiosk.verify.email).fill(email);
  await page.getByLabel(m.kiosk.verify.bookingId).fill(bookingId);
  await page.getByRole('button', { name: m.kiosk.verify.submit }).click();
}

async function toKeycard(page: Page, r: { email: string; bookingId: string }, m = en) {
  await openCheckIn(page);
  await manualLookup(page, r.email, r.bookingId, m);
  await page.getByRole('button', { name: m.kiosk.checkin.confirm }).click();
  await expect(page.getByText(m.kiosk.keycard.instruction)).toBeVisible();
}

test('without a camera the manual form still works', async ({ page }) => {
  await openCheckIn(page);
  await expect(page.getByText(v.cameraUnavailable)).toBeVisible();
  await expect(page.getByLabel(v.email)).toBeEditable();
});

test('manual check-in: details, keycard, room link', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 2 });
  await openCheckIn(page);
  await manualLookup(page, r.email, r.bookingId);
  await expect(page.getByText(c.found, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome, E2E.' })).toBeVisible();
  await expect(page.getByTestId('nights')).toHaveText('2');
  await expect(page.getByRole('button', { name: 'Make my key card' })).toBeVisible();
  await page.getByRole('button', { name: c.confirm }).click();

  await page.getByRole('button', { name: k.simulate }).click();
  await expect(page.getByText(k.beepDetect)).toBeVisible();
  await expect(page.getByRole('progressbar')).toBeVisible();
  await expect(page.getByText(k.beepSuccess)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(k.ready, { exact: true })).toBeVisible();
  await expect(page.getByTestId('room-number')).toHaveText(/^\d{3}$/, { timeout: 10_000 });

  const payload = (await page.locator('figure[data-qr-payload]').getAttribute('data-qr-payload')) ?? '';
  expect(payload.startsWith(`${process.env.APP_BASE_URL?.replace(/\/$/, '')}/room/`)).toBe(true);
  expect(await getReservationStatus(r.id)).toBe('checked_in');

  const roomNumber = await page.getByTestId('room-number').textContent();
  await page.goto(new URL(payload).pathname);
  await expect(page.getByRole('heading', { name: en.room.title.replace('{room}', roomNumber ?? '') })).toBeVisible();
});

test('a keyboard-wedge scanner burst looks up the booking QR', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  await openCheckIn(page);
  await page.getByLabel(v.email).focus();
  await page.keyboard.type(r.qrToken.toUpperCase(), { delay: 5 });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: c.confirm })).toBeVisible();
  await expect(page.getByLabel(v.email)).toHaveCount(0);
});

test('a dropped encode request can be retried without changing the booking', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  await toKeycard(page, r);
  await page.route('**/api/kiosk/checkin', (route) => route.abort(), { times: 1 });
  await page.getByRole('button', { name: k.simulate }).click();
  await expect(page.getByText(k.failed)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: en.common.retry })).toBeVisible();
  await expect(page.getByRole('button', { name: en.common.cancel })).toBeVisible();
  expect(await getReservationStatus(r.id)).toBe('confirmed');

  await page.getByRole('button', { name: en.common.retry }).click();
  await expect(page.getByTestId('room-number')).toBeVisible({ timeout: 10_000 });
  expect(await getReservationStatus(r.id)).toBe('checked_in');
});

test('a double tap on Simulate scan encodes once', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  await toKeycard(page, r);
  let posts = 0;
  page.on('request', (req) => {
    if (req.method() === 'POST' && req.url().endsWith('/api/kiosk/checkin')) posts++;
  });
  await page.getByRole('button', { name: k.simulate }).dblclick();
  await expect(page.getByTestId('room-number')).toBeVisible({ timeout: 10_000 });
  expect(posts).toBe(1);
});

test('an ended session stops check-in and returns to welcome', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  await page.clock.install();
  await toKeycard(page, r);
  await revokeAllSessionsFor(r.id);
  await page.getByRole('button', { name: k.simulate }).click();
  await expect(page.getByText(en.errors.session_expired)).toBeVisible({ timeout: 10_000 });
  await page.clock.fastForward('00:05');
  await expect(page).toHaveURL(/\/kiosk$/);
  expect(await getReservationStatus(r.id)).toBe('confirmed');
});

test('ineligible bookings explain why', async ({ page }) => {
  const cases = [
    [{ status: 'cancelled', arrivalOffset: 0, departureOffset: 2 }, en.errors.cancelled],
    [{ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 }, en.errors.already_checked_in],
    [{ status: 'confirmed', arrivalOffset: 1, departureOffset: 3 }, en.errors.arrival_future.split('{date}')[0]],
    [{ status: 'confirmed', arrivalOffset: -2, departureOffset: -1 }, en.errors.departure_passed],
  ] as const;
  for (const [setup, message] of cases) {
    const r = await createTestReservation({ ...setup });
    await openCheckIn(page);
    await manualLookup(page, r.email, r.bookingId);
    await expect(page.getByRole('alert').filter({ hasText: message })).toBeVisible();
  }
  await openCheckIn(page);
  await page.keyboard.type('f'.repeat(32), { delay: 5 });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert').filter({ hasText: en.errors.not_found })).toBeVisible();
});

test('unknown room links are not found', async ({ page }) => {
  const res = await page.goto(`/room/${'0'.repeat(32)}`);
  expect(res?.status()).toBe(404);
});

test('the done screen returns to welcome by itself, in English', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  await page.context().addCookies([{ name: 'NEXT_LOCALE', value: 'ar', url: 'http://localhost:3000' }]);
  await page.clock.install();
  await toKeycard(page, r, ar);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByRole('button', { name: ar.kiosk.keycard.simulate }).click();
  await expect(page.getByTestId('room-number')).toBeVisible({ timeout: 10_000 });
  await page.clock.fastForward('00:11');
  await expect(page).toHaveURL(/\/kiosk$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('Done ends the session', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  await toKeycard(page, r);
  await page.getByRole('button', { name: k.simulate }).click();
  await expect(page.getByTestId('room-number')).toBeVisible({ timeout: 10_000 });
  // Done signs out with a fire-and-forget DELETE; assert after it has landed, not merely after navigation.
  const signedOut = page.waitForResponse((r) => r.url().endsWith('/api/kiosk/session') && r.request().method() === 'DELETE');
  await page.getByRole('button', { name: en.common.done }).click();
  await expect(page).toHaveURL(/\/kiosk$/);
  expect((await signedOut).ok()).toBe(true);
  const res = await page.request.post('/api/kiosk/checkin');
  expect(res.status()).toBe(401);
});

test('a walk-in with no booking gets a QR to book on their phone', async ({ page, baseURL }) => {
  await openCheckIn(page);
  await expect(page.getByText(c.noBookingTitle)).toBeVisible();
  await expect(page.getByRole('img', { name: c.noBookingQrLabel })).toHaveAttribute('data-qr-payload', `${new URL(baseURL!).origin}/book`);
});

test('the card reader shows MoMo’s own key card design', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  await toKeycard(page, r);
  await expect(page.getByRole('img', { name: k.readerLabel }).locator('image')).toHaveAttribute('href', /momo-keycard/);
});
