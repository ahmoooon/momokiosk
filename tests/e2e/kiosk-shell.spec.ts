import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const en = JSON.parse(readFileSync('messages/en.json', 'utf8'));
const home = en.kiosk.home;

/** Server HTML is visible before React hydrates; fake time only once the shell's timers exist. */
async function waitForShell(page: import('@playwright/test').Page) {
  await page.locator('[data-hydrated="true"]').waitFor();
}

test('root redirects to the welcome screen with 16 languages', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/kiosk$/);
  const languages = page.getByRole('group', { name: en.kiosk.welcome.chooseLanguage }).getByRole('button');
  await expect(languages).toHaveCount(16);
  await expect(page.getByRole('button', { name: 'العربية' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'English' })).toBeVisible();
});

test('choosing Arabic switches to right-to-left, and back', async ({ page }) => {
  await page.goto('/kiosk');
  await waitForShell(page);
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page).toHaveURL(/\/kiosk\/home$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await waitForShell(page);

  await page.getByRole('button', { name: en.common.language }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

// M2 opens Hotel Services, The Playground and Room information; the other tiles stay "Available soon".
const LIVE_TILES = ['services', 'playground', 'room'];

test('dashboard shows check-in/out, the live tiles as links and the rest as not available yet', async ({ page }) => {
  await page.goto('/kiosk/home');
  await expect(page.getByRole('link', { name: home.checkIn })).toBeVisible();
  await expect(page.getByRole('link', { name: home.checkOut })).toBeVisible();
  const list = page.getByRole('list', { name: home.servicesLabel });
  await expect(list.getByRole('listitem')).toHaveCount(7);
  for (const key of LIVE_TILES) await expect(list.getByRole('link', { name: new RegExp(home.tiles[key]) })).toBeVisible();
  const soon = list.getByRole('button');
  await expect(soon).toHaveCount(7 - LIVE_TILES.length);
  for (const tile of await soon.all()) {
    await expect(tile).toBeDisabled();
    await expect(tile).toContainText(home.availableSoon);
  }
});

test('every control on the dashboard is at least 56 px tall', async ({ page }) => {
  await page.goto('/kiosk/home');
  await expect(page.getByRole('link', { name: home.checkIn })).toBeVisible();
  for (const el of await page.locator('main button, main a, header button, header a').all()) {
    const box = await el.boundingBox();
    expect(box?.height ?? 0, (await el.textContent()) ?? '').toBeGreaterThanOrEqual(56);
  }
});

test('idle for 90 s warns, then returns to welcome after 15 s', async ({ page }) => {
  await page.clock.install();
  await page.goto('/kiosk/home');
  await waitForShell(page);
  await page.clock.fastForward('01:31');
  await expect(page.getByRole('dialog', { name: en.kiosk.idle.title })).toBeVisible();
  await page.clock.fastForward('00:16');
  await expect(page).toHaveURL(/\/kiosk$/);
});

test('"I\'m still here" keeps the guest on the page', async ({ page }) => {
  await page.clock.install();
  await page.goto('/kiosk/home');
  await waitForShell(page);
  await page.clock.fastForward('01:31');
  const dialog = page.getByRole('dialog', { name: en.kiosk.idle.title });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: en.kiosk.idle.stillHere }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/kiosk\/home$/);
});
