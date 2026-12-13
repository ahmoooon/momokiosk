import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { LOCALES } from '../../lib/i18n/locales.ts';
import { getServiceClient } from '../../lib/db/client.ts';
import {
  createTestReservation,
  releaseTestReservations,
  removeTestMallDirectories,
  restoreBigBunsSettings,
  saveBigBunsSettings,
  seedTestMallDirectory,
  setBigBunsHours,
  TEST_MALL_ID,
  type BigBunsSnapshot,
} from './helpers/db.ts';

// Arabic reads right to left, and long German/Russian words still fit (M7 spec §6).

test.describe.configure({ mode: 'default' });

const ar = JSON.parse(readFileSync('messages/ar.json', 'utf8'));
const EVENT = '[e2e] Layout batik';
let eventId = '';
let saved: BigBunsSnapshot;

test.beforeAll(async () => {
  saved = await saveBigBunsSettings();
  await setBigBunsHours('00:00', '23:59');
  await seedTestMallDirectory();
  const start = Date.now() + 3 * 60 * 60_000;
  const { data, error } = await getServiceClient()
    .from('events')
    .insert({ title: EVENT, description: 'A test event.', venue: 'Rooftop', fee_myr: 45, starts_at: new Date(start).toISOString(), ends_at: new Date(start + 3_600_000).toISOString() })
    .select('id')
    .single();
  if (error) throw new Error(error.code);
  eventId = data.id;
});
test.afterAll(async () => {
  await restoreBigBunsSettings(saved);
  await removeTestMallDirectories();
  const db = getServiceClient();
  await db.from('translations_cache').delete().eq('source_table', 'events').eq('source_id', eventId);
  await db.from('events').delete().eq('id', eventId);
  await releaseTestReservations();
});

const ROUTES = () => [
  '/kiosk',
  '/kiosk/home',
  '/kiosk/check-in',
  '/kiosk/check-out',
  '/kiosk/services',
  '/kiosk/room',
  '/kiosk/discover',
  '/kiosk/discover?mode=ask',
  '/kiosk/discover?mode=malls',
  `/kiosk/malls/${TEST_MALL_ID}`,
  `/kiosk/discover/${TEST_MALL_ID}`,
  '/kiosk/rides',
  '/kiosk/playground',
  `/kiosk/playground/${eventId}`,
  '/kiosk/big-buns',
];

async function open(page: Page, locale: string, path: string): Promise<void> {
  await page.context().addCookies([{ name: 'NEXT_LOCALE', value: locale, url: 'http://localhost:3000' }]);
  await page.goto(path);
  await page.locator('[data-hydrated="true"]').waitFor();
  await page.waitForLoadState('networkidle');
}

/** Text that must read left to right even inside Arabic: money and booking IDs. */
async function ltrViolations(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    const re = /(RM|MYR)\s?[\d٠-٩]|MOMO-(?!XXXX)[A-Z0-9]{4}-[A-Z0-9]{4}/;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const text = n.textContent ?? '';
      if (!el || !re.test(text) || el.closest('script, style, noscript, template, [hidden], [aria-hidden="true"]')) continue;
      // Inside an Arabic sentence the bidi algorithm keeps "RM 12.00" together; only bare values need isolating.
      if (/[؀-ۿ]/.test(text)) continue;
      if (!el.closest('[dir="ltr"]')) bad.push((n.textContent ?? '').trim());
    }
    return bad;
  });
}

async function checkArabic(page: Page, path: string): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('button', { name: ar.common.language })).toBeVisible();
  const nav = page.locator('header nav').first();
  if (await nav.count()) {
    const box = await nav.boundingBox();
    const width = page.viewportSize()!.width;
    expect(box, path).not.toBeNull();
    expect.soft(box!.x, `${path}: back/home sit on the right`).toBeGreaterThan(width / 2);
  }
  expect.soft(await ltrViolations(page), path).toEqual([]);
}

/** Controls whose label overflows its box, or that are shorter than a 44 px touch target. */
async function cramped(page: Page, marquee: string): Promise<string[]> {
  return page.evaluate((marqueeLabel) => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('button, a[role=button], [role=tab], .chip')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || el.closest('[hidden]')) continue;
      // The start-screen event ticker scrolls its text on purpose.
      if (el.getAttribute('aria-label') === marqueeLabel) continue;
      const label = (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40);
      if (el.scrollWidth > el.clientWidth + 1) out.push(`overflow: ${label}`);
      if (r.height < 44) out.push(`short (${Math.round(r.height)}px): ${label}`);
    }
    return out;
  }, marquee);
}

test('Arabic: every kiosk screen is right to left with prices kept left to right', async ({ page }) => {
  test.setTimeout(180_000);
  for (const path of ROUTES()) {
    await open(page, 'ar', path);
    await checkArabic(page, path);
  }
});

test('Arabic: the Big Buns review and the stay details keep prices and booking IDs left to right', async ({ page }) => {
  await open(page, 'ar', '/kiosk/big-buns');
  const add = page.getByRole('button', { name: ar.kiosk.bigBuns.add }).first();
  await add.click();
  await page.getByTestId('basket-bar').getByRole('button').click();
  await expect(page.getByRole('heading', { name: ar.kiosk.bigBuns.reviewTitle })).toBeVisible();
  await checkArabic(page, 'big-buns review');

  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 2 });
  await open(page, 'ar', '/kiosk/check-in');
  await page.getByLabel(ar.kiosk.verify.email).fill(r.email);
  await page.getByLabel(ar.kiosk.verify.bookingId).fill(r.bookingId);
  await page.getByRole('button', { name: ar.kiosk.verify.submit }).click();
  await expect(page.getByText(r.bookingId)).toBeVisible();
  await checkArabic(page, 'check-in details');
});

for (const locale of ['de', 'ru']) {
  test(`${locale}: long labels fit inside their buttons and tabs`, async ({ page }) => {
    test.setTimeout(180_000);
    const problems: string[] = [];
    for (const path of ROUTES()) {
      await open(page, locale, path);
      const marquee = JSON.parse(readFileSync(`messages/${locale}.json`, 'utf8')).kiosk.start.tickerPause;
      problems.push(...(await cramped(page, marquee)).map((p) => `${path} ${p}`));
    }
    expect(problems).toEqual([]);
  });
}

test('every language fits the start screen: no tile or slab spills its text', async ({ page }) => {
  test.setTimeout(180_000);
  const problems: string[] = [];
  for (const locale of LOCALES) {
    await open(page, locale, '/kiosk');
    const bad = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-fit]')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
        .map((e) => e.dataset.fit),
    );
    problems.push(...bad.map((b) => `${locale}: ${b}`));
  }
  expect(problems).toEqual([]);
});
