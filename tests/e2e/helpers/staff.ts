import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

export const en = JSON.parse(readFileSync('messages/en.json', 'utf8'));

export async function loginAsStaff(page: Page): Promise<void> {
  await page.goto('/staff/login');
  await page.getByLabel(en.staff.login.password).fill(process.env.STAFF_PASSWORD ?? '');
  await page.getByRole('button', { name: en.staff.login.submit }).click();
  await expect(page).toHaveURL(/\/staff$/);
  await expect(page.getByRole('table')).toBeVisible();
}
