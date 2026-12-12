import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';
import { en } from './helpers/staff.ts';

test.afterEach(releaseTestReservations);

const s = en.kiosk.services;
const v = en.kiosk.verify;
type Stay = { id: string; email: string; bookingId: string };

async function verifyManually(page: Page, r: Stay) {
  await page.getByLabel(v.email).fill(r.email);
  await page.getByLabel(v.bookingId).fill(r.bookingId);
  await page.getByRole('button', { name: v.submit }).click();
}

async function requestsFor(reservationId: string) {
  const { data, error } = await getServiceClient()
    .from('service_requests')
    .select('category, quantity, notes, status')
    .eq('reservation_id', reservationId)
    .order('created_at');
  if (error) throw new Error(error.code);
  return data;
}

async function openServices(page: Page) {
  await page.goto('/kiosk/services');
  await page.locator('[data-hydrated="true"]').waitFor();
}

test('request towels: item, quantity, notes, verify, summary, sent; then verified once per visit', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  await openServices(page);
  await expect(page.getByRole('heading', { name: 'Hotel help', level: 1 })).toBeVisible();
  await expect(page.locator('img[src*="towels"]')).toBeVisible();
  await page.getByRole('button', { name: s.items.towels.label }).click();
  await expect(page.getByRole('heading', { name: s.quantityTitle })).toBeVisible();
  await expect(page.getByTestId('quantity')).toHaveText('2');
  await page.getByRole('button', { name: s.next }).click();
  await expect(page.getByLabel(s.notesLabel)).toBeVisible();
  await page.getByRole('button', { name: s.next }).click();
  await verifyManually(page, r);

  await expect(page.getByRole('heading', { name: s.summaryTitle })).toBeVisible();
  const summary = page.getByTestId('request-summary');
  await expect(summary).toContainText(s.items.towels.label);
  await expect(summary).toContainText('2');
  await expect(summary).toContainText(/Room \d{3}/);
  await page.getByRole('button', { name: s.send }).click();
  await expect(page.getByRole('heading', { name: s.doneTitle })).toBeVisible();
  await expect(page.getByText(en.common.status.pending, { exact: true })).toBeVisible();
  expect(await requestsFor(r.id)).toEqual([{ category: 'towels', quantity: 2, notes: null, status: 'pending' }]);

  // Verified once per visit: no second scan.
  await page.getByRole('button', { name: s.another }).click();
  await page.getByRole('button', { name: s.items.maintenance.label }).click();
  await page.getByRole('button', { name: s.next }).click();
  await expect(page.getByText(s.notesRequired)).toBeVisible();
  await page.getByLabel(s.notesLabel).fill('The lamp flickers');
  await page.getByRole('button', { name: s.next }).click();
  await expect(page.getByRole('heading', { name: s.summaryTitle })).toBeVisible();
  await page.getByRole('button', { name: s.send }).click();
  await expect(page.getByRole('heading', { name: s.doneTitle })).toBeVisible();
  expect(await requestsFor(r.id)).toHaveLength(2);

  // The chip signs the guest out at once; the next room action asks for a scan again.
  const chip = page.getByTestId('guest-chip');
  await expect(chip).toHaveCSS('background-color', 'rgb(251, 206, 129)');
  await expect(chip).toContainText(/Room \d{3}/);
  const signedOut = page.waitForResponse((res) => res.url().endsWith('/api/kiosk/session') && res.request().method() === 'DELETE');
  await chip.getByRole('button', { name: en.kiosk.guestChip.end }).click();
  await signedOut;
  await expect(page).toHaveURL(/\/kiosk$/);
  await expect(chip).toBeHidden();
  // Ending the session resets the start screen for the next guest: its entrance plays again.
  expect(await page.getByRole('heading', { level: 1 }).evaluate((h) => h.getAnimations().length)).toBeGreaterThan(0);
  await page.getByRole('link', { name: new RegExp(en.kiosk.home.tiles.services) }).click();
  await page.getByRole('button', { name: s.items.housekeeping.label }).click();
  await page.getByRole('button', { name: s.next }).click();
  await expect(page.getByLabel(v.email)).toBeVisible();
});

test('a stay that is not checked in is asked to check in first', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 2 });
  await openServices(page);
  await page.getByRole('button', { name: s.items.water.label }).click();
  await page.getByRole('button', { name: s.next }).click();
  await page.getByRole('button', { name: s.next }).click();
  await verifyManually(page, r);
  await expect(page.getByRole('alert').filter({ hasText: en.errors.not_checked_in })).toBeVisible();
  expect(await requestsFor(r.id)).toEqual([]);
});

// --- API ------------------------------------------------------------------------------------------

async function verifyInstay(request: APIRequestContext, r: Stay) {
  const res = await request.post('/api/kiosk/lookup', {
    headers: { 'x-kiosk-device': randomUUID() },
    data: { purpose: 'instay', method: 'manual', email: r.email, bookingId: r.bookingId },
  });
  expect(res.status()).toBe(200);
}

function postRequest(request: APIRequestContext, data: Record<string, unknown>, key: string | null = randomUUID()) {
  return request.post('/api/kiosk/requests', { headers: key ? { 'idempotency-key': key } : {}, data });
}

test('API: a repeated idempotency key returns the same request and stores one row', async ({ request }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  await verifyInstay(request, r);
  const key = randomUUID();
  const first = await postRequest(request, { category: 'towels', quantity: 2 }, key);
  const second = await postRequest(request, { category: 'towels', quantity: 2 }, key);
  expect(first.status()).toBe(201);
  expect([200, 201]).toContain(second.status());
  expect((await second.json()).request.id).toBe((await first.json()).request.id);
  expect(await requestsFor(r.id)).toHaveLength(1);
});

test('API: refuses without verification, after check-out elsewhere, and on bad input', async ({ request }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const unverified = await postRequest(request, { category: 'towels', quantity: 2 });
  expect(unverified.status()).toBe(401);
  expect(await unverified.json()).toEqual({ error: 'not_verified' });

  await verifyInstay(request, r);
  expect((await postRequest(request, { category: 'towels', quantity: 9 })).status()).toBe(400);
  expect((await postRequest(request, { category: 'maintenance' })).status()).toBe(400);
  expect((await postRequest(request, { category: 'towels', quantity: 2 }, null)).status()).toBe(400);

  const { error } = await getServiceClient()
    .from('reservations')
    .update({ status: 'checked_out', checked_out_at: new Date().toISOString() })
    .eq('id', r.id);
  expect(error).toBeNull();
  const after = await postRequest(request, { category: 'towels', quantity: 2 });
  expect(after.status()).toBe(401);
  expect(await after.json()).toEqual({ error: 'not_verified' });
});

test('API: at most 10 open requests per stay', async ({ request }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const rows = Array.from({ length: 10 }, () => ({ reservation_id: r.id, category: 'water', quantity: 1, status: 'pending' }));
  expect((await getServiceClient().from('service_requests').insert(rows)).error).toBeNull();
  await verifyInstay(request, r);
  const res = await postRequest(request, { category: 'towels', quantity: 1 });
  expect(res.status()).toBe(409);
  expect(await res.json()).toEqual({ error: 'too_many_open' });
});
