import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';
import { en } from './helpers/staff.ts';

const db = () => getServiceClient();
const p = en.kiosk.playground;
const eventIds: string[] = [];

test.afterEach(async () => {
  await releaseTestReservations();
  if (eventIds.length) await db().from('events').delete().in('id', eventIds.splice(0));
});

type EventPatch = {
  fee_myr?: number | null;
  availability?: string;
  registration_url?: string | null;
  requirements?: string | null;
  is_sample?: boolean;
};

/** A test event starting `startsInMin` from now (negative = in the past), one hour long. */
async function addEvent(title: string, startsInMin: number, patch: EventPatch = {}) {
  const start = Date.now() + startsInMin * 60_000;
  const { data, error } = await db()
    .from('events')
    .insert({
      title: `[e2e] ${title}`,
      description: 'A test event.',
      venue: 'Rooftop',
      starts_at: new Date(start).toISOString(),
      ends_at: new Date(start + 60 * 60_000).toISOString(),
      ...patch,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.code);
  eventIds.push(data.id);
  return data.id;
}

async function remindersFor(reservationId: string) {
  const { data, error } = await db().from('reminders').select('event_id').eq('reservation_id', reservationId);
  if (error) throw new Error(error.code);
  return data;
}

async function openKiosk(page: Page, path: string) {
  await page.goto(path);
  await page.locator('[data-hydrated="true"]').waitFor();
}

async function verifyManually(page: Page, stay: { email: string; bookingId: string }) {
  await page.getByLabel(en.kiosk.verify.email).fill(stay.email);
  await page.getByLabel(en.kiosk.verify.bookingId).fill(stay.bookingId);
  await page.getByRole('button', { name: en.kiosk.verify.submit }).click();
}

test('the list shows upcoming events with fee and availability, and hides ended ones', async ({ page }) => {
  await addEvent('Upcoming batik', 120, { fee_myr: 45, availability: 'limited' });
  await addEvent('Ended yoga', -180);
  await openKiosk(page, '/kiosk');
  await page.getByRole('link', { name: new RegExp(en.kiosk.home.tiles.playground) }).click();
  await expect(page.getByRole('heading', { name: p.title, level: 1 })).toBeVisible();

  const card = page.getByRole('link', { name: /\[e2e\] Upcoming batik/ });
  await expect(card).toContainText('MYR 45.00');
  await expect(card).toContainText(p.availability.limited);
  await expect(page.getByText('[e2e] Ended yoga')).toHaveCount(0);
  await expect(card.locator('img')).toHaveAttribute('src', /rooftop/);
});

test('Remind me verifies in place, saves once, and the room page lists the event', async ({ page }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const id = await addEvent('Sunset session', 240);
  await openKiosk(page, `/kiosk/playground/${id}`);
  await expect(page.getByRole('heading', { name: '[e2e] Sunset session', level: 1 })).toBeVisible();
  await expect(page.getByText(p.free)).toBeVisible();

  await page.getByRole('button', { name: p.remindMe }).click();
  await expect(page.getByRole('heading', { name: p.verifyTitle })).toBeVisible();
  await verifyManually(page, stay);
  await expect(page.getByRole('status').filter({ hasText: p.saved })).toBeVisible();
  expect(await remindersFor(stay.id)).toEqual([{ event_id: id }]);

  await page.getByRole('button', { name: p.remindMe }).click();
  await expect(page.getByRole('status').filter({ hasText: p.alreadySaved })).toBeVisible();
  expect(await remindersFor(stay.id)).toHaveLength(1);

  const { data } = await db().from('reservations').select('room_token').eq('id', stay.id).single();
  await page.goto(`/room/${data!.room_token}`);
  await expect(page.getByRole('region', { name: en.room.remindersTitle })).toContainText('[e2e] Sunset session');
});

test('an ended event says so and offers no reminder; the API refuses it too', async ({ page }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const id = await addEvent('Ended talk', -180);
  await openKiosk(page, `/kiosk/playground/${id}`);
  await expect(page.getByText(p.ended)).toBeVisible();
  await expect(page.getByRole('button', { name: p.remindMe })).toHaveCount(0);

  // Verify through the lookup API so the POST carries an in-stay session.
  const lookup = await page.request.post('/api/kiosk/lookup', {
    data: { purpose: 'instay', method: 'manual', email: stay.email, bookingId: stay.bookingId },
    headers: { 'x-kiosk-device': randomUUID() },
  });
  expect(lookup.ok()).toBe(true);
  const res = await page.request.post('/api/kiosk/reminders', { data: { eventId: id } });
  expect(res.status()).toBe(409);
  expect((await res.json()).error).toBe('event_ended');
});

test('registration shows a QR and the link; a full event hides it but keeps Remind me', async ({ page }) => {
  const url = 'https://example.com/register/e2e';
  const open = await addEvent('Workshop', 300, { registration_url: url, requirements: 'Ages 12+' });
  const full = await addEvent('Full stretch', 360, { registration_url: url, availability: 'full' });

  await openKiosk(page, `/kiosk/playground/${open}`);
  await expect(page.getByRole('heading', { name: p.register })).toBeVisible();
  await expect(page.getByRole('img', { name: p.register })).toBeVisible();
  await expect(page.getByText(url)).toBeVisible();
  await expect(page.getByText('Ages 12+')).toBeVisible();

  await openKiosk(page, `/kiosk/playground/${full}`);
  await expect(page.getByText(p.availability.full, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: p.register })).toHaveCount(0);
  await expect(page.getByRole('button', { name: p.remindMe })).toBeVisible();
});

test('an event removed while its page is open answers Remind me with "no longer available"', async ({ page }) => {
  const stay = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const keep = await addEvent('Still here', 200);
  const doomed = await addEvent('Going away', 220);

  // Verify once on another event so the guest is signed in for the visit.
  await openKiosk(page, `/kiosk/playground/${keep}`);
  await page.getByRole('button', { name: p.remindMe }).click();
  await verifyManually(page, stay);
  await expect(page.getByRole('status').filter({ hasText: p.saved })).toBeVisible();

  // Keep the page as the guest sees it: no live refresh removes the button first.
  await page.routeWebSocket(/realtime/, () => {});
  await openKiosk(page, `/kiosk/playground/${doomed}`);
  await expect(page.getByTestId('guest-chip')).toBeVisible();
  await db().from('events').delete().eq('id', doomed);
  await page.getByRole('button', { name: p.remindMe }).click();
  await expect(page.getByText(p.gone)).toBeVisible();
  expect(await remindersFor(stay.id)).toEqual([{ event_id: keep }]);
});

test('sample events carry a Sample badge', async ({ page }) => {
  await addEvent('Sample showcase', 400, { is_sample: true });
  await openKiosk(page, '/kiosk/playground');
  await expect(page.getByRole('link', { name: /\[e2e\] Sample showcase/ })).toContainText(p.sample);
});
