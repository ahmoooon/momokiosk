import { expect, test, type Page } from '@playwright/test';
import {
  deleteTestOrders,
  releaseTestReservations,
  restoreBigBunsSettings,
  saveBigBunsSettings,
  setBigBunsHours,
  setMenuItemAvailable,
  testDevice,
  type BigBunsSnapshot,
} from './helpers/db.ts';
import { en } from './helpers/staff.ts';

const b = en.kiosk.bigBuns;
const fill = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((t, [k, v]) => t.replace(`{${k}}`, String(v)), text);

let saved: BigBunsSnapshot;
test.beforeAll(async () => {
  saved = await saveBigBunsSettings();
});
test.beforeEach(async ({ page }) => {
  await setBigBunsHours('00:00', '23:59');
  // Orders from this browser use a test device ID, so teardown can remove them.
  const device = testDevice();
  await page.addInitScript((id) => localStorage.setItem('momo.deviceId', id), device);
});
test.afterEach(releaseTestReservations);
test.afterAll(async () => {
  await restoreBigBunsSettings(saved);
  await setMenuItemAvailable('fries', true);
  await deleteTestOrders();
});

async function openMenu(page: Page) {
  await page.goto('/kiosk/big-buns');
  await page.locator('[data-hydrated="true"]').waitFor();
}
const card = (page: Page, name: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) });

test('the Big Buns tile opens the menu, open to everyone', async ({ page }) => {
  await page.goto('/kiosk');
  await page.locator('[data-hydrated="true"]').waitFor();
  await page.getByRole('link', { name: new RegExp(en.kiosk.home.tiles.bigBuns) }).click();
  await expect(page).toHaveURL(/\/kiosk\/big-buns$/);
  await expect(page.getByRole('heading', { name: b.title, level: 1 })).toBeVisible();
  await expect(page.getByTestId('big-buns-status')).toHaveText(fill(b.openNow, { opens: '00:00', closes: '23:59' }));
  await expect(page.getByTestId('promo')).toContainText('Enjoy complimentary fries and a drink with every burger, toastie or hotdog order at lunch.');
  await expect(page.getByTestId('promo')).toContainText(b.promoSuffix);
  await expect(page.getByText(b.source)).toBeVisible();
  await expect(page.getByText(b.priceNote)).toBeVisible();
  // No verification asked to browse.
  await expect(page.getByLabel(en.kiosk.verify.email)).toHaveCount(0);
});

test('categories, prices, Vegetarian tag and photo credit', async ({ page }) => {
  await openMenu(page);
  const beef = card(page, 'Classic Beef');
  await expect(beef).toContainText('RM 25.00');
  await expect(beef).toContainText("Photo: MoMo's menu");
  await expect(beef.locator('img[src*="classic-beef"]')).toBeVisible();
  await expect(beef).toContainText('grilled beef · american cheese');
  await expect(card(page, 'Kimchi')).toContainText(b.vegetarian);
  await expect(beef).not.toContainText(b.vegetarian);
  await page.getByRole('navigation', { name: b.sections }).getByRole('button', { name: b.categories.pasta }).click();
  await expect(page.getByRole('heading', { name: b.categories.pasta, level: 2 })).toBeInViewport();
});

test('alcohol is listed but can’t be added', async ({ page }) => {
  await openMenu(page);
  const tiger = card(page, 'Tiger');
  await expect(tiger).toContainText('RM 24.00');
  await expect(tiger).toContainText(b.counterOnly);
  await expect(tiger.getByRole('button')).toHaveCount(0);
});

test('adding confirms on the button and the basket pill counts', async ({ page }) => {
  await openMenu(page);
  const beef = card(page, 'Classic Beef');
  await expect(page.getByTestId('basket-pill')).toBeHidden();
  await beef.getByRole('button', { name: fill(b.addAria, { name: 'Classic Beef' }) }).click();
  await expect(beef.getByRole('button', { name: fill(b.addAria, { name: 'Classic Beef' }) })).toHaveText(b.added);
  await expect(page.locator('[data-fly]')).toHaveCount(1);
  await expect(page.locator('[data-fly]')).toHaveCount(0);
  await expect(page.getByTestId('basket-pill')).toBeVisible();
  await expect(page.getByTestId('basket-count')).toHaveText('1');
  await expect(page.getByTestId('basket-live')).toContainText('Classic Beef');
  await expect(beef.getByTestId('quantity')).toHaveText('1');
  await beef.getByRole('button', { name: fill(b.increase, { name: 'Classic Beef' }) }).click();
  await expect(beef.getByTestId('quantity')).toHaveText('2');
  await expect(page.getByTestId('basket-count')).toHaveText('2');
  await expect(page.locator('[data-fly]')).toHaveCount(0);
  await expect(page.getByTestId('basket-bar')).toContainText('RM 50.00');
  await beef.getByRole('button', { name: fill(b.decrease, { name: 'Classic Beef' }) }).click();
  await beef.getByRole('button', { name: fill(b.decrease, { name: 'Classic Beef' }) }).click();
  await expect(beef.getByRole('button', { name: fill(b.addAria, { name: 'Classic Beef' }) })).toHaveText(b.add);
  await expect(page.getByTestId('basket-pill')).toBeHidden();
});

test('with reduced motion the count updates with no flying dot', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openMenu(page);
  await page.evaluate(() => {
    const w = window as unknown as { flew: boolean };
    w.flew = false;
    new MutationObserver(() => {
      if (document.querySelector('[data-fly]')) w.flew = true;
    }).observe(document.body, { childList: true, subtree: true });
  });
  await card(page, 'Kimchi').getByRole('button', { name: fill(b.addAria, { name: 'Kimchi' }) }).click();
  await expect(page.getByTestId('basket-count')).toHaveText('1');
  expect(await page.evaluate(() => (window as unknown as { flew: boolean }).flew)).toBe(false);
});

test('sold-out items have no Add button', async ({ page }) => {
  await setMenuItemAvailable('fries', false);
  try {
    await openMenu(page);
    const fries = card(page, 'Fries');
    await expect(fries).toContainText(b.soldOut);
    await expect(fries.getByRole('button')).toHaveCount(0);
  } finally {
    await setMenuItemAvailable('fries', true);
  }
});

test('closed: browsing works, ordering is blocked with the opening time', async ({ page }) => {
  await setBigBunsHours('03:00', '03:01');
  await openMenu(page);
  await expect(page.getByTestId('big-buns-status')).toHaveText(fill(b.closedStatus, { time: '03:00' }));
  await card(page, 'Latte').getByRole('button', { name: fill(b.addAria, { name: 'Latte' }) }).click();
  const review = page.getByTestId('basket-bar').getByRole('button');
  await expect(review).toHaveText(fill(b.closedBar, { time: '03:00' }));
  await expect(review).toBeDisabled();
});
