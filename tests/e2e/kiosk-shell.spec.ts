import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';

const en = JSON.parse(readFileSync('messages/en.json', 'utf8'));
const ar = JSON.parse(readFileSync('messages/ar.json', 'utf8'));

/** Server HTML is visible before React hydrates; fake time only once the shell's timers exist. */
async function waitForShell(page: import('@playwright/test').Page) {
  await page.locator('[data-hydrated="true"]').waitFor();
}

test('choosing Arabic from the language menu switches to right-to-left, and back', async ({ page }) => {
  await page.goto('/kiosk/check-in');
  await waitForShell(page);
  await page.getByRole('button', { name: en.common.language }).click();
  await page.getByRole('menuitemradio', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await waitForShell(page);

  // The pill's label is now in Arabic.
  await page.getByRole('button', { name: ar.common.language }).click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('idle for 90 s warns, then returns to the start screen after 15 s', async ({ page }) => {
  await page.clock.install();
  await page.goto('/kiosk/services');
  await waitForShell(page);
  await page.clock.fastForward('01:31');
  await expect(page.getByRole('dialog', { name: en.kiosk.idle.title })).toBeVisible();
  await page.clock.fastForward('00:16');
  await expect(page).toHaveURL(/\/kiosk$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(new RegExp((Object.values(en.kiosk.start.greeting) as string[]).join('|')));
});

test('"I\'m still here" keeps the guest on the page', async ({ page }) => {
  await page.clock.install();
  await page.goto('/kiosk/services');
  await waitForShell(page);
  await page.clock.fastForward('01:31');
  const dialog = page.getByRole('dialog', { name: en.kiosk.idle.title });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: en.kiosk.idle.stillHere }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/kiosk\/services$/);
});

test('idle in the middle of a signed-in visit ends the session and resets the language', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
  try {
    await page.context().addCookies([{ name: 'NEXT_LOCALE', value: 'ar', url: 'http://localhost:3000' }]);
    await page.clock.install();
    await page.goto('/kiosk/services');
    await waitForShell(page);
    await page.getByRole('button', { name: ar.kiosk.services.items.towels.label }).click();
    await page.getByRole('button', { name: ar.kiosk.services.next }).click();
    await page.getByRole('button', { name: ar.kiosk.services.next }).click();
    await page.getByLabel(ar.kiosk.verify.email).fill(r.email);
    await page.getByLabel(ar.kiosk.verify.bookingId).fill(r.bookingId);
    await page.getByRole('button', { name: ar.kiosk.verify.submit }).click();
    await expect(page.getByRole('heading', { name: ar.kiosk.services.summaryTitle })).toBeVisible();
    expect((await (await page.request.get('/api/kiosk/session')).json()).verified).toBe(true);

    await page.clock.fastForward('01:31');
    await expect(page.getByRole('dialog', { name: ar.kiosk.idle.title })).toBeVisible();
    await page.clock.fastForward('00:16');
    await expect(page).toHaveURL(/\/kiosk$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect.poll(async () => (await (await page.request.get('/api/kiosk/session')).json()).verified).toBe(false);
  } finally {
    await releaseTestReservations();
  }
});
