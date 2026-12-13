import { expect, test, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import {
  createTestReservation,
  deleteTestOrders,
  ordersFor,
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

test('Add turns straight into the quantity stepper and the basket pill counts', async ({ page }) => {
  await openMenu(page);
  const beef = card(page, 'Classic Beef');
  await expect(page.getByTestId('basket-pill')).toBeHidden();
  await beef.getByRole('button', { name: fill(b.addAria, { name: 'Classic Beef' }) }).click();
  // No in-between "Added" state: the stepper shows 1 at once, while the dot is still flying.
  await expect(beef.getByTestId('quantity')).toHaveText('1', { timeout: 300 });
  await expect(beef.getByRole('button', { name: fill(b.addAria, { name: 'Classic Beef' }) })).toHaveCount(0);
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

test('adding from the keyboard moves focus to the new + button', async ({ page }) => {
  await openMenu(page);
  const kimchi = card(page, 'Kimchi');
  await kimchi.getByRole('button', { name: fill(b.addAria, { name: 'Kimchi' }) }).focus();
  await page.keyboard.press('Enter');
  const plus = kimchi.getByRole('button', { name: fill(b.increase, { name: 'Kimchi' }) });
  await expect(plus).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(kimchi.getByTestId('quantity')).toHaveText('2');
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

// --- Ordering (Task 5) ----------------------------------------------------------

const v = en.kiosk.verify;
const add = (page: Page, name: string) => card(page, name).getByRole('button', { name: fill(b.addAria, { name }) }).click();

async function toReview(page: Page) {
  await page.getByTestId('basket-bar').getByRole('button', { name: b.review }).click();
  await expect(page.getByRole('heading', { name: b.reviewTitle })).toBeVisible();
}

async function verifyByEmail(page: Page, r: { email: string; bookingId: string }) {
  await page.getByLabel(v.email).fill(r.email);
  await page.getByLabel(v.bookingId).fill(r.bookingId);
  await page.getByRole('button', { name: v.submit }).click();
}

async function payDemo(page: Page) {
  await expect(page.getByText(en.payment.demoBadge)).toBeVisible();
  await page.getByRole('button', { name: /^Pay MYR/ }).click();
}

test('walk-in: Pay and pick up shows a pickup number', async ({ page }) => {
  await openMenu(page);
  await add(page, 'Classic Beef');
  await card(page, 'Classic Beef').getByRole('button', { name: fill(b.increase, { name: 'Classic Beef' }) }).click();
  await toReview(page);
  await expect(page.getByTestId('review-total')).toHaveText('RM 50.00');
  await expect(page.getByText(b.priceNote)).toBeVisible();
  await page.getByRole('button', { name: b.payPickup }).click();
  await payDemo(page);
  await expect(page.getByRole('heading', { name: b.doneTitle })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('pickup-number')).toHaveText(/^\d+$/);
  await expect(page.getByTestId('order-done')).toContainText(b.paid);
  await page.getByRole('button', { name: b.newOrder }).click();
  await expect(page.getByTestId('basket-pill')).toBeHidden();
  await expect(card(page, 'Classic Beef').getByRole('button', { name: fill(b.addAria, { name: 'Classic Beef' }) })).toHaveText(b.add);
});

test('a hotel guest charges the room; the check-out balance shows it', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  await openMenu(page);
  await add(page, 'Classic Beef');
  await add(page, 'Fries');
  await toReview(page);
  await page.getByRole('button', { name: b.stayingHere }).click();
  await verifyByEmail(page, r);
  const room = page.getByRole('button', { name: /^Bring it to Room \d+$/ });
  await room.click();
  await page.getByRole('button', { name: /^Charge to Room \d+$/ }).click();
  await expect(page.getByRole('heading', { name: b.doneTitle })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('order-done')).toContainText(/On its way to Room \d+\./);
  await expect(page.getByTestId('order-done')).toContainText(/Charged to Room \d+/);
  expect(await ordersFor({ reservationId: r.id })).toHaveLength(1);

  await page.goto('/kiosk/check-out');
  await page.locator('[data-hydrated="true"]').waitFor();
  await verifyByEmail(page, r);
  await expect(page.getByTestId('balance')).toContainText('35.00');
  await expect(page.getByText('Classic Beef')).toBeVisible();
  await expect(page.getByText('Fries')).toBeVisible();
});

test('a signed-in guest is not asked to verify again, and can pay now and pick up', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  await page.goto('/kiosk/services');
  await page.locator('[data-hydrated="true"]').waitFor();
  await page.getByRole('button', { name: en.kiosk.services.items.towels.label }).click();
  await page.getByRole('button', { name: en.kiosk.services.next }).click();
  await page.getByRole('button', { name: en.kiosk.services.next }).click();
  await verifyByEmail(page, r);
  await expect(page.getByTestId('guest-chip')).toBeVisible();

  await openMenu(page);
  await add(page, 'Latte');
  await toReview(page);
  await page.getByRole('button', { name: b.stayingHere }).click();
  await expect(page.getByLabel(v.email)).toHaveCount(0);
  await page.getByRole('button', { name: b.pickUp }).click();
  await page.getByRole('button', { name: b.payNow }).click();
  await payDemo(page);
  await expect(page.getByTestId('pickup-number')).toHaveText(/^\d+$/, { timeout: 10_000 });
  const [o] = await ordersFor({ reservationId: r.id });
  expect([o.payment, o.fulfilment]).toEqual(['pay_now', 'pickup']);
});

test('sold out mid-order: back to review, those lines marked, the rest kept, nothing saved', async ({ page }) => {
  await openMenu(page);
  const device = await page.evaluate(() => localStorage.getItem('momo.deviceId'));
  await add(page, 'Classic Beef');
  await add(page, 'Fries');
  await toReview(page);
  await setMenuItemAvailable('fries', false);
  try {
    await page.getByRole('button', { name: b.payPickup }).click();
    await payDemo(page);
    await expect(page.getByRole('heading', { name: b.reviewTitle })).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('main [role="alert"]')).toContainText(en.errors.unavailable);
    await expect(page.locator('main [role="alert"]')).toContainText(b.notTaken);
    await expect(page.getByTestId('sold-out-lines')).toContainText('Fries');
    await expect(page.getByTestId('sold-out-lines')).toContainText(b.justSoldOut);
    await expect(page.getByTestId('review-lines')).toContainText('Classic Beef');
    await expect(page.getByTestId('review-lines')).not.toContainText('Fries');
    await expect(page.getByTestId('review-total')).toHaveText('RM 25.00');
    expect(await ordersFor({ deviceId: device! })).toHaveLength(0);
  } finally {
    await setMenuItemAvailable('fries', true);
  }
});

test('charge to room is blocked when the stay is no longer checked in', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  await openMenu(page);
  await add(page, 'Cola');
  await toReview(page);
  await page.getByRole('button', { name: b.stayingHere }).click();
  await verifyByEmail(page, r);
  await page.getByRole('button', { name: /^Bring it to Room \d+$/ }).click();
  await getServiceClient().from('reservations').update({ status: 'checked_out', checked_out_at: new Date().toISOString() }).eq('id', r.id);
  await page.getByRole('button', { name: /^Charge to Room \d+$/ }).click();
  await expect(page.locator('main [role="alert"]')).toContainText(b.notCheckedIn);
  expect(await ordersFor({ reservationId: r.id })).toHaveLength(0);
});

test('double tap on Charge makes one order', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  await openMenu(page);
  await add(page, 'Mocha');
  await toReview(page);
  await page.getByRole('button', { name: b.stayingHere }).click();
  await verifyByEmail(page, r);
  await page.getByRole('button', { name: b.pickUp }).click();
  await page.getByRole('button', { name: /^Charge to Room \d+$/ }).dblclick();
  await expect(page.getByTestId('pickup-number')).toHaveText(/^\d+$/, { timeout: 10_000 });
  expect(await ordersFor({ reservationId: r.id })).toHaveLength(1);
});
