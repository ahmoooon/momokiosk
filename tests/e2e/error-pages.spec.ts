import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';

// A server page that fails shows a translated screen with Try again (M8 spec goal 1).
// The test server throws on purpose when the momo_fault cookie names the page.

const en = JSON.parse(readFileSync('messages/en.json', 'utf8'));
const ar = JSON.parse(readFileSync('messages/ar.json', 'utf8'));
const URL0 = 'http://localhost:3000';

async function fault(page: Page, name: string | null, locale = 'en'): Promise<void> {
  const ctx = page.context();
  await ctx.clearCookies({ name: 'momo_fault' });
  const cookies = [{ name: 'NEXT_LOCALE', value: locale, url: URL0 }];
  if (name) cookies.push({ name: 'momo_fault', value: name, url: URL0 });
  await ctx.addCookies(cookies);
}

test.afterAll(releaseTestReservations);

test('a failed kiosk page offers Try again, which recovers once the fault is gone', async ({ page }) => {
  await fault(page, 'playground');
  await page.goto('/kiosk/playground');
  const alert = page.getByRole('alert');
  await expect(alert.getByRole('heading', { name: en.kiosk.errorPage.title })).toBeVisible();
  await expect(alert.getByRole('link', { name: en.kiosk.errorPage.home })).toHaveAttribute('href', '/kiosk');
  const retry = alert.getByRole('button', { name: en.common.retry });
  expect((await retry.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect((await alert.getByRole('link', { name: en.kiosk.errorPage.home }).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);

  await fault(page, null);
  await retry.click();
  await expect(page.getByRole('heading', { level: 1, name: en.kiosk.playground.title })).toBeVisible();
  await expect(page.getByRole('heading', { name: en.kiosk.errorPage.title })).toHaveCount(0);
});

test('the error page speaks Arabic right to left', async ({ page }) => {
  await fault(page, 'big-buns', 'ar');
  await page.goto('/kiosk/big-buns');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('alert').getByRole('heading', { name: ar.kiosk.errorPage.title })).toBeVisible();
  await expect(page.getByRole('alert').getByRole('button', { name: ar.common.retry })).toBeVisible();
});

test('the mall page fails gracefully too', async ({ page }) => {
  await fault(page, 'mall');
  await page.goto('/kiosk/malls/e2e-mall-pavilion');
  await expect(page.getByRole('alert').getByRole('heading', { name: en.kiosk.errorPage.title })).toBeVisible();
});

test('the room page shows Try again when it fails', async ({ page }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
  const { data } = await getServiceClient().from('reservations').select('room_token').eq('id', r.id).single();
  await fault(page, 'inbox');
  await page.goto(`/room/${data!.room_token}`);
  const alert = page.getByRole('alert');
  await expect(alert.getByText(en.kiosk.errorPage.roomBody)).toBeVisible();
  await fault(page, null);
  await alert.getByRole('button', { name: en.common.retry }).click();
  await expect(page.getByText(en.kiosk.errorPage.roomBody)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
