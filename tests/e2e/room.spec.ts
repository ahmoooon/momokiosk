import { expect, test, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';
import { en } from './helpers/staff.ts';

const room = en.room;
const db = () => getServiceClient();
const eventIds: string[] = [];

test.afterEach(async () => {
  await releaseTestReservations();
  if (eventIds.length) await db().from('events').delete().in('id', eventIds.splice(0));
});

async function roomTokenOf(id: string): Promise<string> {
  const { data, error } = await db().from('reservations').select('room_token').eq('id', id).single();
  if (error || !data.room_token) throw new Error('no room token');
  return data.room_token;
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

async function addEvent(title: string, startsInMin: number, durationMin = 60) {
  const start = Date.now() + startsInMin * 60_000;
  const { data, error } = await db()
    .from('events')
    .insert({ title, starts_at: new Date(start).toISOString(), ends_at: new Date(start + durationMin * 60_000).toISOString(), venue: 'Test venue' })
    .select('id')
    .single();
  if (error) throw new Error(error.code);
  eventIds.push(data.id);
  return data.id;
}

async function openRoom(page: Page, reservationId: string) {
  await page.goto(`/room/${await roomTokenOf(reservationId)}`);
  await page.evaluate(() => ((window as unknown as { __noReload: number }).__noReload = 1));
}
const stillSamePage = (page: Page) => page.evaluate(() => (window as unknown as { __noReload?: number }).__noReload);

test('shows requests and charges, and updates statuses live without a reload', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1, roomCharge: 28 });
  const id = await addRequest(r.id, { category: 'towels', quantity: 2 });
  await openRoom(page, r.id);

  const requests = page.getByRole('region', { name: room.requestsTitle });
  await expect(requests).toContainText(en.kiosk.services.items.towels.label);
  await expect(requests.getByText(en.common.status.pending, { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: room.chargesTitle })).toContainText('28.00');

  await db().from('service_requests').update({ status: 'in_progress' }).eq('id', id);
  await expect(requests.getByText(en.common.status.in_progress, { exact: true })).toBeVisible({ timeout: 25_000 });
  await db().from('service_requests').update({ status: 'cancelled' }).eq('id', id);
  await expect(requests.getByText(room.cancelledNote)).toBeVisible({ timeout: 25_000 });
  expect(await stillSamePage(page)).toBe(1);
});

test('reminders: banner for the next event, ended ones last', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const soon = await addEvent('[e2e] Soon event', 90);
  const ended = await addEvent('[e2e] Ended event', -180, 60);
  await db().from('reminders').insert([
    { reservation_id: r.id, event_id: ended },
    { reservation_id: r.id, event_id: soon },
  ]);
  await openRoom(page, r.id);

  await expect(page.getByTestId('event-banner')).toHaveText(room.banner.hours.replace('{title}', '[e2e] Soon event').replace('{hours}', '1'));
  await expect(page.getByTestId('event-banner')).toHaveCSS('background-color', 'rgb(251, 206, 129)');
  await expect(page.getByTestId('room-header')).toHaveCSS('background-color', 'rgb(148, 164, 151)');
  const items = page.getByRole('region', { name: room.remindersTitle }).getByRole('listitem');
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText('[e2e] Soon event');
  await expect(items.nth(1)).toContainText('[e2e] Ended event');
  await expect(items.nth(1)).toContainText(room.endedTag);
});

test('a reminder saved elsewhere appears live', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const ev = await addEvent('[e2e] Live reminder', 30 * 60);
  await openRoom(page, r.id);
  await expect(page.getByText(room.remindersEmpty)).toBeVisible();
  await db().from('reminders').insert({ reservation_id: r.id, event_id: ev });
  await expect(page.getByRole('region', { name: room.remindersTitle })).toContainText('[e2e] Live reminder', { timeout: 25_000 });
  expect(await stillSamePage(page)).toBe(1);
});

test('an empty stay shows the empty states and no charges', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  await openRoom(page, r.id);
  await expect(page.getByText(room.requestsEmpty)).toBeVisible();
  await expect(page.getByText(room.remindersEmpty)).toBeVisible();
  await expect(page.getByRole('region', { name: room.chargesTitle })).toHaveCount(0);
  await expect(page.getByTestId('event-banner')).toHaveCount(0);
});
