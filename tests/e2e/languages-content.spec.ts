import { expect, test, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';

// Staff-entered menu text in the guest's language (M7 spec §5.2). AI_FAKE=1:
// the fake model answers "[<locale>] <text>", and text containing "e2e-busy" makes it busy.

test.describe.configure({ mode: 'serial' });

const NAME = '[e2e] Lychee Fizz';
const BUSY = '[e2e] e2e-busy Toast';
const ids: string[] = [];

async function removeItems(): Promise<void> {
  const db = getServiceClient();
  const { data, error } = await db.from('menu_items').select('id').in('name', [NAME, BUSY]);
  if (error) throw new Error(`lookup failed: ${error.code}`);
  const found = data.map((r) => r.id);
  if (found.length) {
    const c = await db.from('translations_cache').delete().eq('source_table', 'menu_items').in('source_id', found);
    if (c.error) throw new Error(`cache cleanup failed: ${c.error.code}`);
    const m = await db.from('menu_items').delete().in('id', found);
    if (m.error) throw new Error(`item cleanup failed: ${m.error.code}`);
  }
}

test.beforeAll(async () => {
  await removeItems();
  const { data, error } = await getServiceClient()
    .from('menu_items')
    .insert([{ name: NAME, description: 'Lychee soda', category: 'sides', price_myr: 9, sort_order: 9990 }])
    .select('id');
  if (error) throw new Error(`insert failed: ${error.code}`);
  ids.push(...data.map((r) => r.id));
});
test.afterAll(removeItems);

async function openMenu(page: Page, locale: string): Promise<void> {
  await page.context().addCookies([{ name: 'NEXT_LOCALE', value: locale, url: 'http://localhost:3000' }]);
  await page.goto('/kiosk/big-buns');
}
const card = (page: Page, text: string) => page.getByRole('listitem').filter({ hasText: text });

test('a dish staff added is translated once, cached, with its English name underneath', async ({ page }) => {
  await openMenu(page, 'ja');
  const c = card(page, `[ja] ${NAME}`);
  await expect(c.getByRole('heading')).toContainText(`[ja] ${NAME}`);
  await expect(c.getByTestId('name-en')).toHaveText(NAME);
  await expect(c).toContainText('[ja] Lychee soda');
  const { data, error } = await getServiceClient()
    .from('translations_cache')
    .select('locale, field, text')
    .eq('source_table', 'menu_items')
    .eq('source_id', ids[0]);
  if (error) throw new Error(error.code);
  // Tests share the database with the live demo: fake translations are kept apart from real ones.
  expect(data.map((r) => `${r.locale}:${r.field}`).sort()).toEqual(['fake:ja:description', 'fake:ja:name']);
});

test('Gemini busy: the dish shows in English', async ({ page }) => {
  const { error } = await getServiceClient().from('menu_items').insert({ name: BUSY, description: 'Plain toast', category: 'sides', price_myr: 5, sort_order: 9991 });
  if (error) throw new Error(`insert failed: ${error.code}`);
  await openMenu(page, 'ko');
  const c = card(page, BUSY);
  await expect(c.getByRole('heading')).toHaveText(BUSY);
  await expect(c.getByTestId('name-en')).toHaveCount(0);
  await expect(c).toContainText('Plain toast');
});

test('in English nothing is translated', async ({ page }) => {
  await openMenu(page, 'en');
  const c = card(page, NAME);
  await expect(c.getByRole('heading')).toHaveText(NAME);
  await expect(c.getByTestId('name-en')).toHaveCount(0);
});
