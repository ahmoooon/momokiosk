import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { createTestReservation, getReservationStatus, releaseTestReservations } from './helpers/db.ts';

test.afterEach(releaseTestReservations);

const en = JSON.parse(readFileSync('messages/en.json', 'utf8'));
const ar = JSON.parse(readFileSync('messages/ar.json', 'utf8'));
const v = en.kiosk.verify;
const co = en.kiosk.checkout;

/** `m` is the message file for the language on screen (English unless a test sets the cookie). */
async function verifyForCheckout(page: Page, r: { email: string; bookingId: string }, m = en) {
  await page.goto('/kiosk/check-out');
  await page.locator('[data-hydrated="true"]').waitFor();
  await page.getByLabel(m.kiosk.verify.email).fill(r.email);
  await page.getByLabel(m.kiosk.verify.bookingId).fill(r.bookingId);
  await page.getByRole('button', { name: m.kiosk.verify.submit }).click();
}

test('check-out with a room charge: summary, demo payment, done, auto-return', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1, roomCharge: 28 });
  await page.context().addCookies([{ name: 'NEXT_LOCALE', value: 'ar', url: 'http://localhost:3000' }]);
  await page.clock.install();
  await verifyForCheckout(page, r, ar);
  await expect(page.getByTestId('room-number')).toHaveText(/^\d{3}$/);
  await expect(page.getByTestId('balance')).toContainText('28.00');
  await expect(page.getByText(ar.payment.demoBadge)).toBeVisible();
  for (const name of Object.values(ar.payment.methods) as string[]) {
    const box = await page.locator('label').filter({ has: page.getByRole('radio', { name, exact: true }) }).boundingBox();
    expect(box?.height ?? 0, name).toBeGreaterThanOrEqual(56);
  }
  await page.getByRole('button', { name: new RegExp(`^${ar.payment.pay.split(' ')[0]}`) }).click();
  await expect(page.getByRole('heading', { name: ar.kiosk.checkout.doneTitle.replace('{firstName}', 'E2E') })).toBeVisible({ timeout: 10_000 });
  expect(await getReservationStatus(r.id)).toBe('checked_out');

  const res = await page.request.get('/api/kiosk/checkout');
  expect(res.status()).toBe(401);

  await page.clock.fastForward('00:11');
  await expect(page).toHaveURL(/\/kiosk$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await verifyForCheckout(page, r);
  await expect(page.getByRole('alert').filter({ hasText: en.errors.already_checked_out })).toBeVisible();
});

test('check-out with nothing to pay skips the payment', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  await verifyForCheckout(page, r);
  await expect(page.getByText(co.noCharges)).toBeVisible();
  await expect(page.getByText(en.payment.demoBadge)).toHaveCount(0);
  await page.getByRole('button', { name: co.confirm }).click();
  await expect(page.getByRole('heading', { name: co.doneTitle.replace('{firstName}', 'E2E') })).toBeVisible();
  expect(await getReservationStatus(r.id)).toBe('checked_out');
});

test('the API refuses an unpaid balance and a guest who never checked in', async ({ request }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1, roomCharge: 28 });
  const device = randomUUID();
  const lookup = await request.post('/api/kiosk/lookup', {
    headers: { 'x-kiosk-device': device },
    data: { purpose: 'checkout', method: 'qr', token: r.qrToken },
  });
  expect(lookup.status()).toBe(200);
  const unpaid = await request.post('/api/kiosk/checkout', { data: { paid: false } });
  expect(unpaid.status()).toBe(409);
  expect(await unpaid.json()).toEqual({ error: 'payment_required' });
  expect(await getReservationStatus(r.id)).toBe('checked_in');

  const confirmed = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  const notIn = await request.post('/api/kiosk/lookup', {
    headers: { 'x-kiosk-device': device },
    data: { purpose: 'checkout', method: 'qr', token: confirmed.qrToken },
  });
  expect(notIn.status()).toBe(409);
  expect(await notIn.json()).toEqual({ error: 'not_checked_in' });
});
