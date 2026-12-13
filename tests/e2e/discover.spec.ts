import { expect, test, type Page } from '@playwright/test';
import { en } from './helpers/staff.ts';

const d = en.kiosk.discover;
const r = en.kiosk.route;

// Google is never called: the test server runs with MAPS_FAKE=1 (playwright.config.ts).
test.beforeAll(async ({ request }) => {
  expect(await (await request.get('/api/maps/health')).json(), 'maps must be faked in tests').toEqual({ fake: true });
});

async function open(page: Page, path = '/kiosk/discover') {
  await page.goto(path);
  await page.locator('[data-hydrated="true"]').waitFor();
}

const cards = (page: Page) => page.getByTestId('place-card');

test('the Discover KL tile opens the map on local food: numbered cards match numbered pins', async ({ page }) => {
  await open(page, '/kiosk');
  await page.getByRole('link', { name: new RegExp(en.kiosk.home.tiles.discover) }).click();
  await expect(page).toHaveURL(/\/kiosk\/discover/);
  await page.locator('[data-hydrated="true"]').waitFor();
  await expect(page.getByRole('radio', { name: d.chips.food })).toHaveAttribute('aria-checked', 'true');
  await expect(cards(page).first()).toContainText('Restoran Kudu Bin Abdul');
  const count = await cards(page).count();
  expect(count).toBeGreaterThan(1);
  await expect(page.getByTestId('map-standin')).toBeVisible();
  for (let n = 1; n <= count; n++) await expect(page.getByTestId(`pin-${n}`)).toBeVisible();
  await expect(page.getByText(d.hotel, { exact: true })).toBeVisible();
  // Real photos come through our redirect; the card credits the author.
  await expect(cards(page).first().locator('img')).toHaveAttribute('src', /^\/api\/maps\/photo\?name=places%2F/);
  await expect(cards(page).first()).toContainText('Photo: A Google user');
});

test('chips, open now and search: the URL follows and the list changes', async ({ page }) => {
  await open(page);
  await expect(cards(page).first()).toBeVisible();
  await page.getByRole('radio', { name: d.chips.cafes }).click();
  await expect(page).toHaveURL(/cat=cafes/);
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).first()).toContainText('VCR');

  await page.getByRole('radio', { name: d.chips.food }).click();
  await expect(cards(page)).toHaveCount(4);
  await page.getByRole('checkbox', { name: d.openNow }).check();
  await expect(page).toHaveURL(/openNow=1/);
  await expect(cards(page)).toHaveCount(3);
  await expect(page.getByText('Nasi Kandar Pelita Chow Kit')).toBeHidden();

  await page.getByRole('searchbox', { name: d.searchLabel }).fill('e2e-none');
  await page.getByRole('button', { name: d.search, exact: true }).click();
  await expect(page).toHaveURL(/q=e2e-none/);
  await expect(page.getByText(d.empty)).toBeVisible();
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
});

test('maps trouble shows a friendly state with a Google Maps QR, not a crash', async ({ page }) => {
  await open(page, '/kiosk/discover?mode=discover&q=e2e-quota');
  await expect(page.getByRole('alert').filter({ hasText: en.errors.maps_unavailable })).toBeVisible();
  await expect(page.getByRole('img', { name: d.mapsQr })).toHaveAttribute('data-qr-payload', /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=e2e-quota/);
});

test('a place without photo, hours or rating is shown honestly', async ({ page }) => {
  await open(page, '/kiosk/discover?mode=discover&q=e2e-bare');
  const card = cards(page).first();
  await expect(card).toContainText('Gerai Pak Ali');
  await expect(card).toContainText(d.hoursUnavailable);
  await expect(card.getByTestId('no-photo')).toBeVisible();
  await expect(card.locator('img')).toHaveCount(0);
  await expect(card).not.toContainText('★');
});

test('tapping a pin marks its card', async ({ page }) => {
  await open(page);
  await page.getByTestId('pin-2').click();
  await expect(page.getByTestId('pin-2')).toHaveAttribute('aria-pressed', 'true');
  await expect(cards(page).nth(1)).toHaveAttribute('data-active', 'true');
  await expect(cards(page).nth(1)).toBeInViewport();
});

test('Take Me There: changing the mode recalculates; transit lists lines, stops and the final walk', async ({ page }) => {
  await open(page);
  await cards(page).first().click();
  await expect(page).toHaveURL(/\/kiosk\/discover\/fake-food-1\?mode=walk/);
  await expect(page.getByRole('heading', { level: 1, name: 'Restoran Kudu Bin Abdul' })).toBeVisible();
  const summary = page.getByTestId('route-summary');
  await expect(summary).toContainText('3 min');
  await expect(page.getByTestId('route-line')).toBeAttached();
  const qr = page.getByRole('img', { name: r.qrLabel });
  await expect(qr).toHaveAttribute('data-qr-payload', /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&.*travelmode=walking/);

  await page.getByRole('tab', { name: r.modes.drive }).click();
  await expect(page).toHaveURL(/mode=drive/);
  await expect(summary).toContainText('11 min');
  await expect(qr).toHaveAttribute('data-qr-payload', /travelmode=driving/);

  await page.getByRole('tab', { name: r.modes.transit }).click();
  await expect(summary).toContainText('1 h 12 min');
  await expect(summary).toContainText('RM57.20');
  const steps = page.getByTestId('route-steps');
  await expect(steps).toContainText('KL Monorail');
  await expect(steps).toContainText('KLIA Ekspres');
  await expect(steps).toContainText('9 stops');
  await expect(steps).toContainText('towards KL Sentral');
  await expect(steps.locator('li').last()).toContainText('Walk to the terminal');
  await expect(qr).toHaveAttribute('data-qr-payload', /travelmode=transit/);
  await expect(page.getByTestId('directions-link')).toContainText('google.com/maps/dir/');
  await expect(page.getByTestId('directions-address')).toContainText('Jalan Tuanku Abdul Rahman');
});

test('a mode with no route says so and still offers the Google Maps QR', async ({ page }) => {
  await open(page, '/kiosk/discover/fake-noroute?mode=walk');
  await expect(page.getByText(r.noRoute.walk)).toBeVisible();
  await expect(page.getByRole('img', { name: r.qrLabel })).toHaveAttribute('data-qr-payload', /destination_place_id=fake-noroute/);
});

function countRequests(page: Page, path: string) {
  const urls: string[] = [];
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === path) urls.push(req.url());
  });
  return urls;
}

test('the Malls chip opens malls mode (M6)', async ({ page }) => {
  await open(page);
  await page.getByRole('radio', { name: d.chips.malls }).click();
  await expect(page).toHaveURL(/mode=malls/);
  await expect(page.getByRole('heading', { name: en.kiosk.malls.title })).toBeVisible();
});

test('switching chips back and forth asks once per chip; the answer is kept', async ({ page }) => {
  const searches = countRequests(page, '/api/maps/search');
  await open(page);
  await expect(cards(page)).toHaveCount(4);
  for (const chip of [d.chips.cafes, d.chips.food, d.chips.cafes, d.chips.food]) {
    await page.getByRole('radio', { name: chip }).click();
    await expect(cards(page).first()).toBeVisible();
  }
  await expect(cards(page)).toHaveCount(4);
  expect(searches).toHaveLength(2);
});

test('Take Me There asks once per mode, and coming back to the place asks nothing new', async ({ page }) => {
  const routes = countRequests(page, '/api/maps/route');
  const places = countRequests(page, '/api/maps/place');
  const searches = countRequests(page, '/api/maps/search');
  await open(page);
  await cards(page).first().click();
  const summary = page.getByTestId('route-summary');
  await expect(summary).toContainText('3 min');
  for (const [mode, time] of [[r.modes.drive, '11 min'], [r.modes.walk, '3 min'], [r.modes.drive, '11 min']] as const) {
    await page.getByRole('tab', { name: mode }).click();
    await expect(summary).toContainText(time);
  }
  expect(routes).toHaveLength(2);
  await page.getByRole('button', { name: en.common.back }).click();
  await expect(cards(page).first()).toBeVisible();
  await cards(page).first().click(); // the card opens on Walk again
  await expect(summary).toContainText('3 min');
  expect(routes).toHaveLength(2);
  expect(places).toHaveLength(1);
  expect(searches).toHaveLength(1);
});
