import { expect, test, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { en } from './helpers/staff.ts';
import {
  createTestReservation,
  deleteTestOrders,
  releaseTestReservations,
  removeTestMallDirectories,
  restoreBigBunsSettings,
  saveBigBunsSettings,
  seedTestMallDirectory,
  setBigBunsHours,
  TEST_MALL_ID,
  type BigBunsSnapshot,
} from './helpers/db.ts';

// Network outage on every live kiosk call (M8 spec goal 2): the guest sees the
// translated "couldn't connect" text and, once the network is back, the retry
// path (a Retry button or the same submit button) works.

test.describe.configure({ mode: 'default' });

const NETWORK = en.errors.network;
const RETRY = en.common.retry;
let saved: BigBunsSnapshot;
let eventId = '';

test.beforeAll(async () => {
  saved = await saveBigBunsSettings();
  await setBigBunsHours('00:00', '23:59');
  await seedTestMallDirectory();
  const start = Date.now() + 3 * 60 * 60_000;
  const { data, error } = await getServiceClient()
    .from('events')
    .insert({ title: '[e2e] Outage talk', description: 'A test event.', venue: 'Rooftop', starts_at: new Date(start).toISOString(), ends_at: new Date(start + 3_600_000).toISOString() })
    .select('id')
    .single();
  if (error) throw new Error(error.code);
  eventId = data.id;
});
test.afterAll(async () => {
  await restoreBigBunsSettings(saved);
  await removeTestMallDirectories();
  const db = getServiceClient();
  await db.from('reminders').delete().eq('event_id', eventId);
  await db.from('translations_cache').delete().eq('source_table', 'events').eq('source_id', eventId);
  await db.from('events').delete().eq('id', eventId);
  await deleteTestOrders();
  await releaseTestReservations();
});

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.locator('[data-hydrated="true"]').waitFor();
}

/** Cuts `pattern` off, runs `trigger`, expects the network message, restores the network. */
async function cut(page: Page, pattern: string, trigger: () => Promise<void>): Promise<void> {
  await page.route(pattern, (route) => route.abort());
  await trigger();
  await expect(page.getByRole('alert').filter({ hasText: NETWORK }).first()).toBeVisible();
  await page.unroute(pattern);
}

async function verify(page: Page, r: { email: string; bookingId: string }): Promise<void> {
  await page.getByLabel(en.kiosk.verify.email).fill(r.email);
  await page.getByLabel(en.kiosk.verify.bookingId).fill(r.bookingId);
  await page.getByRole('button', { name: en.kiosk.verify.submit }).click();
}

const retryIn = (page: Page) => page.getByRole('alert').filter({ hasText: NETWORK }).getByRole('button', { name: RETRY });

test('booking lookup: the same button works again once the network is back', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 2 });
  await open(page, '/kiosk/check-in');
  await cut(page, '**/api/kiosk/lookup', () => verify(page, r));
  await page.getByRole('button', { name: en.kiosk.verify.submit }).click();
  await expect(page.getByText(r.bookingId)).toBeVisible();
});

test('hotel services: Send works again once the network is back', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
  const s = en.kiosk.services;
  await open(page, '/kiosk/services');
  await page.getByRole('button', { name: s.items.towels.label }).click();
  await page.getByRole('button', { name: s.next }).click();
  await page.getByRole('button', { name: s.next }).click();
  await verify(page, r);
  await cut(page, '**/api/kiosk/requests', () => page.getByRole('button', { name: s.send }).click());
  await page.getByRole('button', { name: s.send }).click();
  await expect(page.getByRole('heading', { name: s.doneTitle })).toBeVisible();
});

test('event reminder: Remind me works again once the network is back', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
  const p = en.kiosk.playground;
  await open(page, `/kiosk/playground/${eventId}`);
  await page.getByRole('button', { name: p.remindMe }).click();
  await verify(page, r);
  await expect(page.getByText(p.saved)).toBeVisible();
  // Saved once; now cut the network and save again (same answer: already saved).
  await page.reload();
  await expect(page.getByRole('button', { name: en.kiosk.guestChip.end })).toBeVisible();
  await cut(page, '**/api/kiosk/reminders', () => page.getByRole('button', { name: p.remindMe }).click());
  await page.getByRole('button', { name: p.remindMe }).click();
  await expect(page.getByText(p.alreadySaved)).toBeVisible();
});

test('Big Buns: Pay works again once the network is back', async ({ page }) => {
  const b = en.kiosk.bigBuns;
  await open(page, '/kiosk/big-buns');
  await page.getByRole('button', { name: b.addAria.replace('{name}', 'Classic Beef') }).click();
  await page.getByTestId('basket-bar').getByRole('button', { name: b.review }).click();
  await page.getByRole('button', { name: b.payPickup }).click();
  await expect(page.getByText(en.payment.demoBadge)).toBeVisible();
  await cut(page, '**/api/kiosk/orders', () => page.getByRole('button', { name: /^Pay MYR/ }).click());
  // A failed payment returns to the review; paying again goes through.
  await page.getByRole('button', { name: b.payPickup }).click();
  await page.getByRole('button', { name: /^Pay MYR/ }).click();
  await expect(page.getByTestId('pickup-number')).toHaveText(/^\d+$/, { timeout: 10_000 });
});

test('Ask MoMo: Try again asks the same question once the network is back', async ({ page }) => {
  const a = en.kiosk.ask;
  await open(page, '/kiosk/discover?mode=ask');
  await page.getByRole('textbox', { name: a.label }).fill('Nasi lemak near the hotel?');
  await cut(page, '**/api/ai/ask', () => page.getByRole('button', { name: a.ask, exact: true }).click());
  await retryIn(page).click();
  await expect(page.getByRole('alert').filter({ hasText: NETWORK })).toHaveCount(0);
  await expect(page.getByTestId('ask-reply')).toBeVisible();
});

test('Discover KL: Try again reloads the places', async ({ page }) => {
  await cut(page, '**/api/maps/search**', () => open(page, '/kiosk/discover'));
  await retryIn(page).click();
  await expect(page.getByTestId('place-card').first()).toBeVisible();
});

test('Take me there: Try again reloads the route', async ({ page }) => {
  await cut(page, '**/api/maps/route**', () => open(page, '/kiosk/discover/fake-food-1?mode=walk'));
  await retryIn(page).click();
  await expect(page.getByTestId('route-summary')).toContainText('3 min');
});

test('Rides: Try again reloads the airport routes', async ({ page }) => {
  await cut(page, '**/api/maps/route**', () => open(page, '/kiosk/rides'));
  await expect(retryIn(page)).toHaveCount(2);
  await retryIn(page).first().click();
  await retryIn(page).first().click();
  await expect(page.getByTestId('ride-drive')).toContainText('11 min');
  await expect(retryIn(page)).toHaveCount(0);
});

test('Malls: Try again reloads the mall list', async ({ page }) => {
  await cut(page, '**/api/malls/list**', () => open(page, '/kiosk/discover?mode=malls'));
  await retryIn(page).click();
  await expect(page.getByText('Pavilion Kuala Lumpur').first()).toBeVisible();
});

test('a mall page, its brand search and a store page all offer Try again', async ({ page }) => {
  await cut(page, '**/api/malls/place**', () => open(page, `/kiosk/malls/${TEST_MALL_ID}`));
  await retryIn(page).click();
  await expect(page.getByTestId('directory')).toBeVisible();

  await cut(page, '**/api/malls/brand**', async () => {
    await page.getByRole('searchbox', { name: en.kiosk.malls.findInMall.replace('{mall}', 'Pavilion Kuala Lumpur') }).fill('Prada');
    await page.getByRole('button', { name: en.kiosk.discover.search, exact: true }).click();
  });
  await retryIn(page).click();
  await expect(page.getByTestId('store-row').first()).toBeVisible();

  await cut(page, '**/api/malls/store**', () => open(page, `/kiosk/malls/${TEST_MALL_ID}/stores/e2e-store-prada-pav`));
  await retryIn(page).click();
  await expect(page.getByRole('heading', { name: 'Prada Malaysia Kuala Lumpur Pavilion', level: 1 })).toBeVisible();
});

test('the kiosk says when the device is offline, and stops saying it when it is back', async ({ page, context }) => {
  await open(page, '/kiosk');
  const banner = page.getByRole('status').filter({ hasText: en.kiosk.offline });
  await expect(banner).toHaveCount(0);
  await context.setOffline(true);
  await expect(banner).toBeVisible();
  await context.setOffline(false);
  await expect(banner).toHaveCount(0);
});
