import { expect, test, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { en, loginAsStaff } from './helpers/staff.ts';

// Staff Malls tab (M6 spec §5.8). MAPS_FAKE=1 adds two fixture sources, so no mall website is fetched.

const today = () => new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
const m = en.staff.malls;
const fill = (s: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((acc, [k, v]) => acc.replace(`{${k}}`, String(v)), s);

async function clean(): Promise<void> {
  const db = getServiceClient();
  const dirs = await db.from('mall_directories').delete().like('place_id', 'e2e-mall-%');
  if (dirs.error) throw new Error(`cleanup failed: ${dirs.error.code}`);
  const hits = await db.from('rate_limits').delete().like('key', 'mall-import:e2e-%');
  if (hits.error) throw new Error(`cleanup failed: ${hits.error.code}`);
}

async function openMalls(page: Page): Promise<void> {
  await loginAsStaff(page);
  await page.getByRole('navigation', { name: en.staff.tabs.label }).getByRole('link', { name: en.staff.tabs.malls }).click();
  await expect(page.getByRole('heading', { level: 1, name: m.title })).toBeVisible();
}

const row = (page: Page, name: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });

async function reimport(page: Page, name: string): Promise<void> {
  await row(page, name).getByRole('button', { name: m.reimport }).click();
  const dialog = page.getByRole('dialog', { name: fill(m.confirmTitle, { mall: name }) });
  await expect(dialog.getByText(m.confirmBody)).toBeVisible();
  await dialog.getByRole('button', { name: m.confirm }).click();
}

test.beforeEach(clean);
test.afterAll(clean);

test('the Malls tab lists every directory source with its website', async ({ page }) => {
  await openMalls(page);
  for (const name of ['Pavilion Kuala Lumpur', 'The Exchange TRX', 'E2E Import Mall', 'E2E Broken Mall']) {
    await expect(row(page, name)).toBeVisible();
  }
  await expect(row(page, 'E2E Import Mall')).toContainText('fixture:pavilion.html');
  await expect(row(page, 'E2E Import Mall')).toContainText(m.never);
  await expect(row(page, 'Pavilion Kuala Lumpur')).toContainText('https://www.pavilion-kl.com/shop/');
});

test('Re-import saves a fresh snapshot after confirming', async ({ page }) => {
  await openMalls(page);
  await reimport(page, 'E2E Import Mall');
  await expect(page.getByRole('status')).toHaveText(fill(m.imported, { count: 4 }));
  await expect(row(page, 'E2E Import Mall')).toContainText(fill(m.asOf, { date: today(), count: 4 }));
});

test('Cancel keeps the dialog from importing', async ({ page }) => {
  await openMalls(page);
  await row(page, 'E2E Import Mall').getByRole('button', { name: m.reimport }).click();
  await page.getByRole('dialog').getByRole('button', { name: m.cancel }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(row(page, 'E2E Import Mall')).toContainText(m.never);
});

test('a failed import keeps the last good list and says why', async ({ page }) => {
  const { saveDirectory } = await import('../../lib/db/malls.ts');
  await saveDirectory({ placeId: 'e2e-mall-broken', name: 'E2E Broken Mall', url: 'fixture:broken.html', parser: 'pavilion', minStores: 1 }, [
    { name: 'Old Store A', lot: null, category: null, detailUrl: null },
    { name: 'Old Store B', lot: null, category: null, detailUrl: null },
    { name: 'Old Store C', lot: null, category: null, detailUrl: null },
    { name: 'Old Store D', lot: null, category: null, detailUrl: null },
    { name: 'Old Store E', lot: null, category: null, detailUrl: null },
  ]);
  await openMalls(page);
  await expect(row(page, 'E2E Broken Mall')).toContainText(fill(m.asOf, { date: today(), count: 5 }));
  await reimport(page, 'E2E Broken Mall');
  await expect(page.getByRole('status')).toHaveText(fill(m.failed, { reason: m.reasons.too_few, date: today() }));
  await expect(row(page, 'E2E Broken Mall')).toContainText(fill(m.asOf, { date: today(), count: 5 }));
  await expect(row(page, 'E2E Broken Mall')).toContainText(fill(m.lastError, { date: today(), reason: m.reasons.too_few }));
});

test('a second Re-import of the same mall within two minutes is refused', async ({ page }) => {
  await openMalls(page);
  await reimport(page, 'E2E Import Mall');
  await expect(page.getByRole('status')).toHaveText(fill(m.imported, { count: 4 }));
  await reimport(page, 'E2E Import Mall');
  await expect(page.getByRole('status')).toContainText(m.rateLimited.split('{')[0].trim());
});

test('the import API is for staff only', async ({ request }) => {
  const res = await request.post('/api/staff/malls/import', { data: { placeId: 'e2e-mall-import' } });
  expect(res.status()).toBe(401);
});

test('the import API rejects an unknown source', async ({ page }) => {
  await loginAsStaff(page);
  const res = await page.request.post('/api/staff/malls/import', { data: { placeId: 'not-a-mall' } });
  expect(res.status()).toBe(404);
});
