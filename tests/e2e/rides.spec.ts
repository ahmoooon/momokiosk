import { expect, test, type Page } from '@playwright/test';
import { en } from './helpers/staff.ts';

const ri = en.kiosk.rides;
const r = en.kiosk.route;

// Google is never called: the test server runs with MAPS_FAKE=1 (playwright.config.ts).
test.beforeAll(async ({ request }) => {
  expect(await (await request.get('/api/maps/health')).json(), 'maps must be faked in tests').toEqual({ fake: true });
});

async function open(page: Page, path = '/kiosk/rides') {
  await page.goto(path);
  await page.locator('[data-hydrated="true"]').waitFor();
}

test('the Rides tile opens airports with KLIA Terminal 1 selected and live routes', async ({ page }) => {
  await open(page, '/kiosk');
  await page.getByRole('link', { name: new RegExp(en.kiosk.home.tiles.transport) }).click();
  await expect(page).toHaveURL(/\/kiosk\/rides/);
  const picker = page.getByRole('group', { name: ri.airportsLabel });
  const selected = picker.locator('[aria-current="page"]');
  await expect(selected).toContainText(ri.airports.klia1);
  await expect(selected).toContainText(ri.selected);

  const car = page.getByTestId('ride-drive');
  await expect(car).toContainText(ri.byCar);
  await expect(car).toContainText('11 min');
  const train = page.getByTestId('ride-transit');
  await expect(train).toContainText('1 h 12 min');
  await expect(train).toContainText('RM57.20');
  await expect(train).toContainText('Leaves at 10:05');
  await expect(train.getByRole('img', { name: r.qrLabel })).toHaveAttribute('data-qr-payload', /destination_place_id=ChIJw_aELYe_zTERW_kdoxnF2zE.*travelmode=transit/);
});

test('choosing Subang changes the selection and the routes', async ({ page }) => {
  await open(page);
  await page.getByRole('link', { name: new RegExp(ri.airports.subang.replace(/[()]/g, '\\$&')) }).click();
  await expect(page).toHaveURL(/airport=subang/);
  const selected = page.getByRole('group', { name: ri.airportsLabel }).locator('[aria-current="page"]');
  await expect(selected).toContainText(ri.airports.subang);
  await expect(page.getByTestId('ride-drive').getByRole('img', { name: r.qrLabel })).toHaveAttribute(
    'data-qr-payload',
    /destination_place_id=ChIJr03Y-mlOzDERlMh7TQEFEvM.*travelmode=driving/,
  );
});

test('Show route opens Take Me There for the airport', async ({ page }) => {
  await open(page);
  await page.getByTestId('ride-transit').getByRole('link', { name: ri.showRoute }).click();
  await expect(page).toHaveURL(/\/kiosk\/discover\/ChIJw_aELYe_zTERW_kdoxnF2zE\?mode=transit/);
  await expect(page.getByTestId('route-steps')).toContainText('KLIA Ekspres');
});

test('Grab guidance: steps and official QR codes, and nothing that books', async ({ page }) => {
  await open(page);
  const grab = page.getByRole('region', { name: ri.grab.title });
  await expect(grab).toContainText(ri.grab.note);
  await expect(grab.getByRole('listitem')).toHaveCount(4);
  const payload = (name: string) => grab.getByRole('img', { name }).getAttribute('data-qr-payload');
  expect(await payload(ri.grab.grabQr)).toBe('https://www.grab.com/my/transport/');
  expect(await payload(ri.grab.dropOffQr)).toContain('KLIA Terminal 1');
  expect(await payload(ri.grab.appStore)).toMatch(/^https:\/\/apps\.apple\.com\//);
  expect(await payload(ri.grab.googlePlay)).toBe('https://play.google.com/store/apps/details?id=com.grabtaxi.passenger');
  await expect(page.locator('a[href^="grab:"], a[href*="grab.com"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /book/i })).toHaveCount(0);
});

test('going back to an airport shows its routes again without asking', async ({ page }) => {
  const routes: string[] = [];
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === '/api/maps/route') routes.push(req.url());
  });
  await open(page);
  await expect(page.getByTestId('ride-drive')).toContainText('11 min');
  for (const key of ['subang', 'klia1', 'subang'] as const) {
    await page.getByRole('link', { name: new RegExp(ri.airports[key].replace(/[()]/g, '\\$&')) }).click();
    await expect(page).toHaveURL(new RegExp(`airport=${key}`));
    await expect(page.getByTestId('ride-drive')).toContainText('11 min');
  }
  expect(routes).toHaveLength(4); // drive + train, for each of the two airports
});
