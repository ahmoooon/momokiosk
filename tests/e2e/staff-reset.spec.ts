import { expect, test } from '@playwright/test';
import { createTestReservation, getReservationStatus } from './helpers/db.ts';
import { en, loginAsStaff } from './helpers/staff.ts';

// Runs last (the `reset` project depends on all others): leaves the DB on the seed set.
test('Reset demo asks first, then restores exactly the seed set', async ({ page }) => {
  const extra = await createTestReservation({ status: 'confirmed', arrivalOffset: 30, departureOffset: 31 });
  await loginAsStaff(page);
  const rows = page.getByRole('table').locator('tbody tr');
  const before = await rows.count();
  expect(before).toBeGreaterThan(12);

  await page.getByRole('button', { name: en.staff.reset.button }).click();
  const dialog = page.getByRole('dialog', { name: en.staff.reset.confirmTitle });
  await expect(dialog).toContainText(en.staff.reset.confirmBody);
  await dialog.getByRole('button', { name: en.common.cancel }).click();
  await expect(dialog).toBeHidden();
  await expect(rows).toHaveCount(before);

  await page.getByRole('button', { name: en.staff.reset.button }).click();
  await dialog.getByRole('button', { name: en.staff.reset.confirm }).click();
  await expect(page.getByRole('status')).toContainText(en.staff.reset.done.replace('{count}', '12'));
  await expect(rows).toHaveCount(12);

  await expect(getReservationStatus(extra.id)).rejects.toThrow();
});
