import { expect, test, type Page } from '@playwright/test';
import { removeTestMallDirectories, seedTestMallDirectory, TEST_MALL_ID } from './helpers/db.ts';
import { en } from './helpers/staff.ts';

const m = en.kiosk.malls;
const d = en.kiosk.discover;

// Google and the mall websites are never called: MAPS_FAKE=1 answers from tests/fixtures.
test.beforeAll(async ({ request }) => {
  expect(await (await request.get('/api/maps/health')).json(), 'maps must be faked in tests').toEqual({ fake: true });
  await seedTestMallDirectory();
});
test.afterAll(removeTestMallDirectories);

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.locator('[data-hydrated="true"]').waitFor();
}
const cards = (page: Page) => page.getByTestId('place-card');
const search = async (page: Page, text: string) => {
  await page.getByRole('searchbox').fill(text);
  await page.getByRole('button', { name: d.search, exact: true }).click();
};

test('the Malls chip opens malls within 20 km; Show more adds the next page without repeats', async ({ page }) => {
  await open(page, '/kiosk/discover');
  await page.getByRole('radio', { name: d.chips.malls }).click();
  await expect(page).toHaveURL(/mode=malls/);
  await expect(page.getByRole('heading', { name: m.title })).toBeVisible();
  await expect(page.getByText(m.notComplete)).toBeVisible();
  await expect(page.getByText(m.scope)).toBeVisible();
  await expect(cards(page)).toHaveCount(19);
  const pavilion = cards(page).filter({ hasText: 'Pavilion Kuala Lumpur' });
  await expect(pavilion).toContainText(m.directoryBadge);
  await expect(pavilion).toContainText(/straight line/);
  await expect(page.getByTestId('pin-19')).toBeVisible();
  await page.getByRole('button', { name: m.more }).click();
  await expect(cards(page)).toHaveCount(22);
  await expect(page.getByRole('button', { name: m.more })).toHaveCount(0);
  await expect(page.getByText(m.end)).toBeVisible();
});

test('a brand across malls: grouped by mall, both sources labelled, stores in no mall apart', async ({ page }) => {
  await open(page, '/kiosk/discover?mode=malls');
  await search(page, 'Prada');
  await expect(page).toHaveURL(/q=Prada/);
  const pav = page.getByTestId(`mall-group-${TEST_MALL_ID}`);
  const row = pav.getByTestId('store-row').filter({ hasText: 'Prada Malaysia Kuala Lumpur Pavilion' });
  await expect(row).toContainText(m.confirmed);
  await expect(row).toContainText('Listed in mall directory, as of');
  await expect(row).toContainText('Lot 2.22.00 & 3.24.00');
  await expect(page.getByTestId('mall-group-e2e-mall-klcc')).toContainText(m.noDirectory);
  await expect(page.getByRole('heading', { name: m.outside })).toBeVisible();
  await expect(page.getByTestId('outside')).toContainText('Prada Outlet Street');
  await expect(page.getByText(m.storesNotComplete)).toBeVisible();
  await expect(page.getByText('Pradaxx')).toHaveCount(0);
});

test('a brand in more malls than we look up still names every group', async ({ page }) => {
  await open(page, '/kiosk/discover?mode=malls');
  await search(page, 'E2E Many Malls');
  const groups = page.locator('[data-testid^="mall-group-e2e-mall-many-"]');
  await expect(groups).toHaveCount(6);
  for (const g of await groups.all()) {
    await expect(g.getByRole('link').first()).toHaveText(/\S/);
  }
  await expect(page.getByText(m.unnamedMall)).toHaveCount(1);
});

test('Pavilion → Prada → store details → Take Me There', async ({ page }) => {
  await open(page, '/kiosk/discover?mode=malls');
  await cards(page).filter({ hasText: 'Pavilion Kuala Lumpur' }).click();
  await expect(page).toHaveURL(new RegExp(`/kiosk/malls/${TEST_MALL_ID}`));
  await expect(page.getByRole('heading', { name: 'Pavilion Kuala Lumpur', level: 1 })).toBeVisible();
  await expect(page.getByTestId('distances')).toContainText('straight line');
  await expect(page.getByTestId('distances')).toContainText('by road');
  await expect(page.getByTestId('directory')).toContainText('https://www.pavilion-kl.com/shop/');
  await expect(page.getByTestId('directory')).toContainText('4 stores');
  await expect(page.getByTestId('directory').getByRole('img', { name: m.directoryQr })).toBeVisible();
  await expect(page.getByTestId('mall-photo')).toHaveCount(5);
  await expect(page.getByTestId('week-hours').locator('[aria-current="date"]')).toHaveCount(1);

  await page.getByRole('searchbox', { name: m.findInMall.replace('{mall}', 'Pavilion Kuala Lumpur') }).fill('Prada');
  await page.getByRole('button', { name: d.search, exact: true }).click();
  const rows = page.getByTestId('store-row');
  await expect(rows.filter({ hasText: 'Prada Outlet Street' })).toContainText('Near Pavilion Kuala Lumpur');
  await rows.filter({ hasText: 'Prada Malaysia Kuala Lumpur Pavilion' }).getByRole('link').first().click();

  await expect(page).toHaveURL(new RegExp(`/kiosk/malls/${TEST_MALL_ID}/stores/e2e-store-prada-pav`));
  await expect(page.getByRole('heading', { name: 'Prada Malaysia Kuala Lumpur Pavilion', level: 1 })).toBeVisible();
  await expect(page.getByText('Inside Pavilion Kuala Lumpur (Google Maps)')).toBeVisible();
  await expect(page.getByText('Lot 2.22.00 & 3.24.00, Level 2 & 3, Couture Pavilion')).toBeVisible();
  await page.getByRole('link', { name: m.takeMeThere }).click();
  await expect(page).toHaveURL(/\/kiosk\/discover\/e2e-store-prada-pav/);
  await expect(page.getByTestId('route-summary')).toBeVisible();
});

test('a store only in the directory is marked unconfirmed and offers the way to the mall', async ({ page }) => {
  await open(page, `/kiosk/malls/${TEST_MALL_ID}?q=Miu%20Miu`);
  const row = page.getByTestId('store-row').filter({ hasText: 'Miu Miu' });
  await expect(row).toContainText(m.notConfirmed);
  await expect(row).toContainText('Lot 2.10.00');
  await row.getByRole('link', { name: m.takeToMall }).click();
  await expect(page).toHaveURL(new RegExp(`/kiosk/discover/${TEST_MALL_ID}`));
});

test('Google unavailable: directory listings still show, with a notice', async ({ page }) => {
  await open(page, '/kiosk/discover?mode=malls');
  await search(page, 'e2e-quota boutique');
  await expect(page.getByText(m.googleUnavailable)).toBeVisible();
  await expect(page.getByTestId('store-row').filter({ hasText: 'E2E Quota Boutique' })).toContainText(m.notConfirmed);
});

test('a brand found nowhere says so, without claiming the list is complete', async ({ page }) => {
  await open(page, '/kiosk/discover?mode=malls&q=zzzz');
  await expect(page.getByText(m.empty.replace('{q}', 'zzzz'))).toBeVisible();
});

test('another chip leaves malls mode', async ({ page }) => {
  await open(page, '/kiosk/discover?mode=malls');
  await page.getByRole('radio', { name: d.chips.cafes }).click();
  await expect(page).toHaveURL(/cat=cafes/);
  await expect(page.getByRole('heading', { name: d.title })).toBeVisible();
});
