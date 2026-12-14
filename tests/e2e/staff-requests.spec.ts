import { expect, test, type Browser, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';
import { en, loginAsStaff } from './helpers/staff.ts';

test.afterEach(releaseTestReservations);

const db = () => getServiceClient();
const r = en.staff.requests;
const status = en.common.status;
const LIVE = { timeout: 25_000 };

async function stayInfo(id: string): Promise<{ roomNumber: string; roomToken: string }> {
  const { data, error } = await db().from('reservations').select('room_token, rooms(number)').eq('id', id).single();
  if (error || !data.room_token || !data.rooms) throw new Error('stay not checked in');
  return { roomNumber: data.rooms.number, roomToken: data.room_token };
}

async function addRequest(reservationId: string, row: { category: string; quantity?: number | null; notes?: string | null; status?: string }) {
  const { data, error } = await db()
    .from('service_requests')
    .insert({ reservation_id: reservationId, quantity: null, ...row })
    .select('id')
    .single();
  if (error) throw new Error(error.code);
  return data.id;
}

/** The guest asks for towels ×2 at an iPad-sized kiosk in its own browser context. */
async function requestTowelsAtKiosk(browser: Browser, stay: { email: string; bookingId: string }) {
  const context = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true });
  const kiosk = await context.newPage();
  const s = en.kiosk.services;
  await kiosk.goto('/kiosk/services');
  await kiosk.locator('[data-hydrated="true"]').waitFor();
  await kiosk.getByRole('button', { name: s.items.towels.label }).click();
  await kiosk.getByRole('button', { name: s.next }).click();
  await kiosk.getByRole('button', { name: s.next }).click();
  await kiosk.getByLabel(en.kiosk.verify.email).fill(stay.email);
  await kiosk.getByLabel(en.kiosk.verify.bookingId).fill(stay.bookingId);
  await kiosk.getByRole('button', { name: en.kiosk.verify.submit }).click();
  await kiosk.getByRole('button', { name: s.send }).click();
  await expect(kiosk.getByRole('heading', { name: s.doneTitle })).toBeVisible();
  await context.close();
}

// Match the room cell exactly: "202" also appears inside dates like 2026.
const rowFor = (page: Page, roomNumber: string) =>
  page.getByRole('row').filter({ has: page.getByRole('cell', { name: roomNumber, exact: true }) });

async function openRequests(page: Page, filter?: string) {
  await page.goto(filter ? `/staff/requests?filter=${filter}` : '/staff/requests');
  await expect(page.getByRole('heading', { name: r.title, level: 1 })).toBeVisible();
}

test('showcase: a kiosk request appears in the queue, and Start and Complete reach the room page live', async ({ page, browser }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const { roomNumber, roomToken } = await stayInfo(stay.id);
  await requestTowelsAtKiosk(browser, stay);

  await loginAsStaff(page);
  const tabs = page.getByRole('navigation', { name: en.staff.tabs.label });
  await tabs.getByRole('link', { name: /Requests \(\d+\)/ }).click();
  await expect(page).toHaveURL(/\/staff\/requests$/);
  const row = rowFor(page, roomNumber);
  await expect(row).toContainText('E2E');
  await expect(row).toContainText(en.kiosk.services.items.towels.label);
  await expect(row).toContainText('2');
  await expect(row.getByText(status.pending, { exact: true })).toBeVisible();
  await expect(row.getByText(status.pending, { exact: true })).toHaveCSS('background-color', 'rgb(251, 206, 129)');

  const roomPage = await page.context().newPage();
  await roomPage.goto(`/room/${roomToken}`);
  const roomRequests = roomPage.getByRole('region', { name: en.room.requestsTitle });
  await expect(roomRequests.getByText(status.pending, { exact: true })).toBeVisible();

  await row.getByRole('button', { name: r.actions.start }).click();
  await expect(row.getByText(status.in_progress, { exact: true })).toBeVisible();
  await expect(roomRequests.getByText(status.in_progress, { exact: true })).toBeVisible(LIVE);

  await row.getByRole('button', { name: r.actions.complete }).click();
  // Completed requests leave the Open filter.
  await expect(row).toHaveCount(0);
  await expect(roomRequests.getByText(status.completed, { exact: true })).toBeVisible(LIVE);
  await openRequests(page, 'completed');
  await expect(rowFor(page, roomNumber).getByText(status.completed, { exact: true })).toBeVisible();
});

test('Cancel asks first, then moves the request to Cancelled and tells the guest', async ({ page }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const { roomNumber, roomToken } = await stayInfo(stay.id);
  await addRequest(stay.id, { category: 'water', quantity: 2 });

  await loginAsStaff(page);
  await openRequests(page);
  const row = rowFor(page, roomNumber);
  await row.getByRole('button', { name: r.actions.cancel }).click();
  const dialog = page.getByRole('dialog', { name: r.cancelTitle });
  await dialog.getByRole('button', { name: r.keep }).click();
  await expect(dialog).toBeHidden();
  await expect(row.getByText(status.pending, { exact: true })).toBeVisible();

  await row.getByRole('button', { name: r.actions.cancel }).click();
  await dialog.getByRole('button', { name: r.cancelConfirm }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole('link', { name: r.filters.cancelled }).click();
  await expect(page).toHaveURL(/filter=cancelled/);
  await expect(rowFor(page, roomNumber).getByText(status.cancelled, { exact: true })).toBeVisible();

  await page.goto(`/room/${roomToken}`);
  await expect(page.getByText(en.room.cancelledNote)).toBeVisible();
});

test('a stale page gets a conflict message and a refreshed list', async ({ page }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const { roomNumber } = await stayInfo(stay.id);
  await addRequest(stay.id, { category: 'toiletries', quantity: 1 });

  await loginAsStaff(page);
  const stale = await page.context().newPage();
  // Keep page B stale: no live updates reach it.
  await stale.routeWebSocket(/realtime/, () => {});
  await openRequests(stale);
  await openRequests(page);

  await rowFor(page, roomNumber).getByRole('button', { name: r.actions.start }).click();
  await expect(rowFor(page, roomNumber).getByText(status.in_progress, { exact: true })).toBeVisible();

  const staleRow = rowFor(stale, roomNumber);
  await staleRow.getByRole('button', { name: r.actions.start }).click();
  await expect(stale.getByRole('status').filter({ hasText: en.errors.conflict })).toBeVisible();
  await expect(staleRow.getByText(status.in_progress, { exact: true })).toBeVisible();
});

test('notes with markup show as literal text in the queue and on the room page', async ({ page }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const { roomNumber, roomToken } = await stayInfo(stay.id);
  await addRequest(stay.id, { category: 'other', notes: '<b>hi</b>' });

  await loginAsStaff(page);
  await openRequests(page);
  const row = rowFor(page, roomNumber);
  await expect(row.getByText('<b>hi</b>', { exact: true })).toBeVisible();
  await expect(row.locator('b')).toHaveCount(0);

  await page.goto(`/room/${roomToken}`);
  const roomRequests = page.getByRole('region', { name: en.room.requestsTitle });
  await expect(roomRequests.getByText('<b>hi</b>', { exact: true })).toBeVisible();
  await expect(roomRequests.locator('b')).toHaveCount(0);
});

test('PATCH refuses invalid moves, unknown ids and callers without a staff session', async ({ page, request }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const id = await addRequest(stay.id, { category: 'towels', quantity: 1, status: 'completed' });

  const anonymous = await request.patch(`/api/staff/requests/${id}`, { data: { from: 'completed', to: 'pending' } });
  expect(anonymous.status()).toBe(401);

  await loginAsStaff(page);
  const invalid = await page.request.patch(`/api/staff/requests/${id}`, { data: { from: 'completed', to: 'pending' } });
  expect(invalid.status()).toBe(400);
  expect((await invalid.json()).error).toBe('invalid_input');

  const unknown = await page.request.patch('/api/staff/requests/00000000-0000-4000-8000-000000000000', {
    data: { from: 'pending', to: 'in_progress' },
  });
  expect(unknown.status()).toBe(404);

  const notUuid = await page.request.patch('/api/staff/requests/nope', { data: { from: 'pending', to: 'in_progress' } });
  expect(notUuid.status()).toBe(404);
});
