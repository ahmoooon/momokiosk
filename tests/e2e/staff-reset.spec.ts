import { expect, test } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { createTestReservation, getReservationStatus } from './helpers/db.ts';
import { en, loginAsStaff } from './helpers/staff.ts';

// Runs last (the `reset` project depends on all others): leaves the DB on the seed set.
test('Reset demo asks first, then restores exactly the seed set', async ({ page }) => {
  const extra = await createTestReservation({ status: 'confirmed', arrivalOffset: 30, departureOffset: 31 });
  const db = getServiceClient();
  // A staff-created (non-sample) event must survive the reset (M2 spec §6.9); teardown removes it.
  const staffEvent = await db
    .from('events')
    .insert({ title: '[e2e] staff event', starts_at: new Date(Date.now() + 86_400_000).toISOString() })
    .select('id')
    .single();
  expect(staffEvent.error).toBeNull();
  // M5: staff edits to the menu and hours go back to the published menu.
  expect((await db.from('menu_items').update({ price_myr: 99, available: false }).eq('code', 'classic-beef')).error).toBeNull();
  expect((await db.from('menu_items').insert({ category: 'sides', name: '[e2e] staff item', price_myr: 1 })).error).toBeNull();
  expect((await db.from('big_buns_settings').update({ opens_at: '03:00', closes_at: '03:01' }).eq('id', 1)).error).toBeNull();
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

  const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count;
  expect(await count(db.from('events').select('id', { count: 'exact', head: true }).eq('is_sample', true))).toBe(4);
  expect(await count(db.from('service_requests').select('id', { count: 'exact', head: true }))).toBe(2);
  expect(await count(db.from('events').select('id', { count: 'exact', head: true }).eq('id', staffEvent.data!.id))).toBe(1);

  expect(await count(db.from('menu_items').select('id', { count: 'exact', head: true }))).toBe(70);
  expect(await count(db.from('menu_items').select('id', { count: 'exact', head: true }).eq('counter_only', true))).toBe(27);
  const beef = await db.from('menu_items').select('price_myr, available').eq('code', 'classic-beef').single();
  expect(beef.data).toEqual({ price_myr: 25, available: true });
  const settings = await db.from('big_buns_settings').select('opens_at, closes_at, pickup_seq').eq('id', 1).single();
  expect(settings.data).toEqual({ opens_at: '12:00:00', closes_at: '22:30:00', pickup_seq: 0 });
  expect(await count(db.from('orders').select('id', { count: 'exact', head: true }).is('reservation_id', null))).toBe(0);
});
