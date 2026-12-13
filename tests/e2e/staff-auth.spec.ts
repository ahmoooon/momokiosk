import { expect, test } from '@playwright/test';
import { BOOKING_ID_REGEX } from '../../lib/ids/booking-id.ts';
import { en, loginAsStaff } from './helpers/staff.ts';

test('staff pages redirect to login when signed out', async ({ page }) => {
  await page.goto('/staff');
  await expect(page).toHaveURL(/\/staff\/login$/);
});

test('staff APIs refuse requests without a session', async ({ request }) => {
  const res = await request.post('/api/staff/reset');
  expect(res.status()).toBe(401);
  expect(await res.json()).toEqual({ error: 'unauthorized' });
});

test('a wrong password is rejected with a message', async ({ page }) => {
  await page.goto('/staff/login');
  await page.getByLabel(en.staff.login.password).fill('definitely-not-the-password');
  await page.getByRole('button', { name: en.staff.login.submit }).click();
  await expect(page.locator('form').getByRole('alert')).toContainText(en.staff.login.wrongPassword);
  await expect(page).toHaveURL(/\/staff\/login$/);
});

test('the right password shows the reservations table', async ({ page }) => {
  await loginAsStaff(page);
  const rows = page.getByRole('table').locator('tbody tr');
  expect(await rows.count()).toBeGreaterThanOrEqual(12);
  for (const id of await page.getByTestId('booking-id').allTextContents()) expect(id).toMatch(BOOKING_ID_REGEX);
  await expect(page.getByRole('table').getByText(en.common.status.checked_in).first()).toBeVisible();
  await expect(page.getByRole('table').locator('thead')).toHaveCSS('background-color', 'rgb(251, 206, 129)');
  const active = page.getByRole('navigation', { name: en.staff.tabs.label }).locator('[aria-current="page"]');
  await expect(active).toHaveCSS('background-color', 'rgb(38, 48, 42)');
  await expect(active).toHaveCSS('color', 'rgb(255, 248, 236)');
});

test('status chips filter the table', async ({ page }) => {
  await loginAsStaff(page);
  const group = page.getByRole('group', { name: en.staff.filters.label });
  await group.getByRole('button', { name: en.common.status.cancelled }).click();
  const rows = page.getByRole('table').locator('tbody tr');
  expect(await rows.count()).toBeGreaterThanOrEqual(1);
  for (const row of await rows.all()) await expect(row).toContainText(en.common.status.cancelled);
});

test('Refresh keeps the staff session', async ({ page }) => {
  await loginAsStaff(page);
  await page.getByRole('button', { name: en.staff.refresh }).click();
  await expect(page).toHaveURL(/\/staff$/);
  await expect(page.getByRole('table')).toBeVisible();
});

test('logging out ends the session', async ({ page }) => {
  await loginAsStaff(page);
  await page.getByRole('button', { name: en.staff.logout }).click();
  await expect(page).toHaveURL(/\/staff\/login$/);
  await page.goto('/staff');
  await expect(page).toHaveURL(/\/staff\/login$/);
});

test('staff pages stay English and left to right whatever language the kiosk chose', async ({ page }) => {
  await page.context().addCookies([{ name: 'NEXT_LOCALE', value: 'ar', url: 'http://localhost:3000' }]);
  await page.goto('/staff/login');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await loginAsStaff(page);
  await page.goto('/staff');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByText(en.common.status.pending).or(page.getByRole('heading')).first()).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/[؀-ۿ]/);
});
