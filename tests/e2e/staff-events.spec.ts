import { expect, test, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { addDays, klToday } from '../../lib/time.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';
import { en, loginAsStaff } from './helpers/staff.ts';

const db = () => getServiceClient();
const ev = en.staff.events;
const f = ev.form;

test.afterEach(async () => {
  await releaseTestReservations();
  await db().from('events').delete().like('title', '[e2e] Pottery%');
});

async function eventIdByTitle(title: string): Promise<string> {
  const { data, error } = await db().from('events').select('id').eq('title', title).single();
  if (error) throw new Error(`event ${title}: ${error.code}`);
  return data.id;
}

async function openEvents(page: Page) {
  await loginAsStaff(page);
  await page.getByRole('navigation', { name: en.staff.tabs.label }).getByRole('link', { name: en.staff.tabs.events }).click();
  await expect(page.getByRole('heading', { name: ev.title, level: 1 })).toBeVisible();
}

async function fillPottery(dialog: ReturnType<Page['getByRole']>) {
  await dialog.getByLabel(f.title).fill('[e2e] Pottery night');
  await dialog.getByLabel(f.description).fill('Throw a bowl on the wheel.');
  await dialog.getByLabel(f.venue).fill('Studio');
  await dialog.getByLabel(f.startsAt).fill(`${addDays(klToday(), 1)}T19:00`);
  await dialog.getByLabel(f.fee, { exact: true }).fill('30');
  await dialog.getByLabel(f.availability).selectOption('limited');
}

test('add and edit an event; the kiosk shows it', async ({ page }) => {
  await openEvents(page);
  await page.getByRole('button', { name: ev.add }).click();
  const dialog = page.getByRole('dialog', { name: ev.add });
  await fillPottery(dialog);
  await dialog.getByRole('button', { name: ev.save }).click();
  await expect(dialog).toBeHidden();

  const upcoming = page.getByRole('region', { name: ev.upcoming });
  const row = upcoming.getByRole('listitem').filter({ hasText: '[e2e] Pottery night' });
  await expect(row).toContainText('MYR 30.00');
  await expect(row).toContainText('7:00');

  const kiosk = await page.context().newPage();
  await kiosk.goto('/kiosk/playground');
  const card = kiosk.getByRole('link', { name: /\[e2e\] Pottery night/ });
  await expect(card).toContainText('MYR 30.00');
  await expect(card).toContainText(en.kiosk.playground.availability.limited);

  await row.getByRole('button', { name: ev.edit }).click();
  const edit = page.getByRole('dialog', { name: ev.edit });
  await expect(edit.getByLabel(f.startsAt)).toHaveValue(`${addDays(klToday(), 1)}T19:00`);
  await edit.getByLabel(f.title).fill('[e2e] Pottery night (moved)');
  await edit.getByRole('button', { name: ev.save }).click();
  await expect(edit).toBeHidden();
  await expect(upcoming).toContainText('[e2e] Pottery night (moved)');

  await kiosk.goto(`/kiosk/playground/${await eventIdByTitle('[e2e] Pottery night (moved)')}`);
  await expect(kiosk.getByRole('heading', { name: '[e2e] Pottery night (moved)', level: 1 })).toBeVisible();
});

test('the form refuses an http link and an end before the start, and saves nothing', async ({ page }) => {
  await openEvents(page);
  await page.getByRole('button', { name: ev.add }).click();
  const dialog = page.getByRole('dialog', { name: ev.add });
  await fillPottery(dialog);
  await dialog.getByLabel(f.registrationUrl).fill('http://example.com/register');
  await dialog.getByLabel(f.endsAt).fill(`${addDays(klToday(), 1)}T18:00`);
  await dialog.getByRole('button', { name: ev.save }).click();

  await expect(dialog.getByText(f.errors.registrationUrl)).toBeVisible();
  await expect(dialog.getByText(f.errors.endsAt)).toBeVisible();
  await expect(dialog.getByLabel(f.registrationUrl)).toHaveAttribute('aria-invalid', 'true');
  const { count } = await db().from('events').select('id', { count: 'exact', head: true }).like('title', '[e2e] Pottery%');
  expect(count).toBe(0);
});

test('removing an event says how many guests saved it, then clears it from the kiosk and room page', async ({ page }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const start = new Date(Date.now() + 26 * 3_600_000).toISOString();
  const { data: event } = await db().from('events').insert({ title: '[e2e] Pottery remove', starts_at: start }).select('id').single();
  await db().from('reminders').insert({ reservation_id: stay.id, event_id: event!.id });
  const { data: res } = await db().from('reservations').select('room_token').eq('id', stay.id).single();
  const room = await page.context().newPage();
  await room.goto(`/room/${res!.room_token}`);
  const reminders = room.getByRole('region', { name: en.room.remindersTitle });
  await expect(reminders).toContainText('[e2e] Pottery remove');

  await openEvents(page);
  const row = page.getByRole('listitem').filter({ hasText: '[e2e] Pottery remove' });
  await row.getByRole('button', { name: ev.remove }).click();
  const dialog = page.getByRole('dialog', { name: ev.confirmRemove.title });
  await expect(dialog).toContainText('1 guest saved a reminder.');
  await dialog.getByRole('button', { name: ev.confirmRemove.confirm }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toHaveCount(0);

  await room.reload();
  await expect(reminders).not.toContainText('[e2e] Pottery remove');
  await room.goto('/kiosk/playground');
  await expect(room.getByText('[e2e] Pottery remove')).toHaveCount(0);
});

test('event APIs refuse callers without a staff session', async ({ request }) => {
  expect((await request.post('/api/staff/events', { data: {} })).status()).toBe(401);
  const id = '00000000-0000-4000-8000-000000000000';
  expect((await request.patch(`/api/staff/events/${id}`, { data: {} })).status()).toBe(401);
  expect((await request.delete(`/api/staff/events/${id}`)).status()).toBe(401);
  expect((await request.get(`/api/staff/events/${id}`)).status()).toBe(401);
});
