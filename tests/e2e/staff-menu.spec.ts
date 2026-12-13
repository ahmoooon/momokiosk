import { expect, test, type Locator, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import {
  restoreBigBunsSettings,
  restoreMenuItem,
  saveBigBunsSettings,
  saveMenuItem,
  setMenuItemAvailable,
  type BigBunsSnapshot,
  type MenuItemSnapshot,
} from './helpers/db.ts';
import { en, loginAsStaff } from './helpers/staff.ts';

const m = en.staff.menu;
const f = m.form;
const b = en.kiosk.bigBuns;
const cats = b.categories;
const db = () => getServiceClient();

let settings: BigBunsSnapshot;
let beef: MenuItemSnapshot;
test.beforeAll(async () => {
  settings = await saveBigBunsSettings();
  beef = await saveMenuItem('classic-beef');
});
test.afterAll(async () => {
  await restoreBigBunsSettings(settings);
  await restoreMenuItem(beef);
  await setMenuItemAvailable('fries', true);
  await db().from('menu_items').delete().like('name', '[e2e]%');
});

async function openMenuTab(page: Page) {
  await loginAsStaff(page);
  await page.getByRole('navigation', { name: en.staff.tabs.label }).getByRole('link', { name: en.staff.tabs.menu }).click();
  await expect(page.getByRole('heading', { name: m.title, level: 1 })).toBeVisible();
}
const section = (page: Page, category: keyof typeof cats) => page.getByRole('region', { name: cats[category] });
/** The switch flips on press; wait for the save before looking at the kiosk. */
async function flip(page: Page, toggle: Locator) {
  const saved = page.waitForResponse((r) => r.url().includes('/api/staff/menu/') && r.request().method() === 'PATCH');
  await toggle.click();
  expect((await saved).status()).toBe(200);
}
const row = (where: Locator, name: string) => where.getByRole('listitem').filter({ has: where.page().getByRole('heading', { name, exact: true }) });

async function kioskCard(page: Page, name: string) {
  const kiosk = await page.context().newPage();
  await kiosk.goto('/kiosk/big-buns');
  await kiosk.locator('[data-hydrated="true"]').waitFor();
  return kiosk.getByRole('listitem').filter({ has: kiosk.getByRole('heading', { name, exact: true }) });
}

test('mark sold out shows on the kiosk', async ({ page }) => {
  await openMenuTab(page);
  const fries = row(section(page, 'sides'), 'Fries');
  const toggle = fries.getByRole('switch', { name: m.available });
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await flip(page, toggle);
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(fries).toContainText(m.soldOut);

  const card = await kioskCard(page, 'Fries');
  await expect(card).toContainText(b.soldOut);
  await expect(card.getByRole('button')).toHaveCount(0);

  await flip(page, toggle);
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await card.page().reload();
  await expect(card.getByRole('button', { name: new RegExp(b.add) })).toBeVisible();
});

test('edit a price shows on the kiosk', async ({ page }) => {
  await openMenuTab(page);
  const item = row(section(page, 'burgers'), 'Classic Beef');
  await expect(item).toContainText('RM 25.00');
  await item.getByRole('button', { name: m.edit }).click();
  const dialog = page.getByRole('dialog', { name: m.editTitle });
  await expect(dialog.getByLabel(f.name)).toHaveValue('Classic Beef');
  await dialog.getByLabel(f.price).fill('26');
  await dialog.getByRole('button', { name: f.save }).click();
  await expect(dialog).toBeHidden();
  await expect(item).toContainText('RM 26.00');

  const card = await kioskCard(page, 'Classic Beef');
  await expect(card).toContainText('RM 26.00');
});

test('add and delete an item', async ({ page }) => {
  await openMenuTab(page);
  const sides = section(page, 'sides');
  await sides.getByRole('button', { name: m.addTo.replace('{category}', cats.sides) }).click();
  const dialog = page.getByRole('dialog', { name: m.addTitle });
  await expect(dialog.getByLabel(f.category)).toHaveValue('sides');
  await dialog.getByLabel(f.name).fill('[e2e] Onion rings');
  await dialog.getByLabel(f.description).fill('battered · ketchup');
  await dialog.getByLabel(f.price).fill('12.5');
  await dialog.getByLabel(f.vegetarian).check();
  await dialog.getByText('Kimchi', { exact: true }).click();
  await expect(dialog.getByRole('radio', { name: 'Kimchi', exact: true })).toBeChecked();
  await dialog.getByRole('button', { name: f.save }).click();
  await expect(dialog).toBeHidden();

  const added = row(sides, '[e2e] Onion rings');
  await expect(added).toContainText('RM 12.50');
  await expect(added).toContainText(b.vegetarian);
  const card = await kioskCard(page, '[e2e] Onion rings');
  await expect(card).toContainText('RM 12.50');
  await expect(card.locator('img')).toHaveAttribute('src', /kimchi/);
  await expect(card).toContainText("Photo: MoMo's menu");

  await added.getByRole('button', { name: m.remove }).click();
  const confirm = page.getByRole('dialog', { name: m.removeTitle.replace('{name}', '[e2e] Onion rings') });
  await confirm.getByRole('button', { name: m.removeConfirm }).click();
  await expect(added).toHaveCount(0);
  const { count } = await db().from('menu_items').select('id', { count: 'exact', head: true }).eq('name', '[e2e] Onion rings');
  expect(count).toBe(0);
});

test('invalid price is refused with a message', async ({ page }) => {
  await openMenuTab(page);
  await section(page, 'sides').getByRole('button', { name: m.addTo.replace('{category}', cats.sides) }).click();
  const dialog = page.getByRole('dialog', { name: m.addTitle });
  await dialog.getByLabel(f.name).fill('[e2e] Bad price');
  await dialog.getByLabel(f.price).fill('12.345');
  await dialog.getByRole('button', { name: f.save }).click();
  await expect(dialog.getByText(f.errors.price)).toBeVisible();
  await expect(dialog.getByLabel(f.price)).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.getByLabel(f.price)).toBeFocused();
  const { count } = await db().from('menu_items').select('id', { count: 'exact', head: true }).eq('name', '[e2e] Bad price');
  expect(count).toBe(0);
});

test('change hours and promotion', async ({ page }) => {
  await openMenuTab(page);
  const form = page.getByRole('form', { name: m.settings.title });
  await form.getByLabel(m.settings.opensAt).fill('11:00');
  await form.getByLabel(m.settings.closesAt).fill('10:00');
  await form.getByRole('button', { name: m.settings.save }).click();
  await expect(form.getByText(m.settings.errors.hours)).toBeVisible();

  await form.getByLabel(m.settings.closesAt).fill('23:00');
  await form.getByLabel(m.settings.promo).fill('[e2e] Two milkshakes for one.');
  await form.getByRole('button', { name: m.settings.save }).click();
  await expect(form.getByRole('status')).toHaveText(m.settings.saved);
  const { data } = await db().from('big_buns_settings').select('opens_at, closes_at, promo').eq('id', 1).single();
  expect(data).toEqual({ opens_at: '11:00:00', closes_at: '23:00:00', promo: '[e2e] Two milkshakes for one.' });

  const kiosk = await page.context().newPage();
  await kiosk.goto('/kiosk/big-buns');
  await expect(kiosk.getByTestId('promo')).toContainText('[e2e] Two milkshakes for one.');
});
