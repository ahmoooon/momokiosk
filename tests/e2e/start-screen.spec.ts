import { expect, test, type Page } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { en } from './helpers/staff.ts';

const s = en.kiosk.start;
const tiles = en.kiosk.home.tiles;
const GREETINGS = Object.values(s.greeting) as string[];

async function open(page: Page) {
  await page.goto('/kiosk');
  await page.locator('[data-hydrated="true"]').waitFor();
}

async function chooseLanguage(page: Page, name: string) {
  // Found by role, not label: the label is in whichever language is showing.
  await page.locator('button[aria-haspopup="menu"]').first().click();
  await page.getByRole('menuitemradio', { name }).click();
}

async function expectNoScroll(page: Page) {
  const m = await page.evaluate(() => ({
    sh: document.documentElement.scrollHeight,
    sw: document.documentElement.scrollWidth,
    h: innerHeight,
    w: innerWidth,
    overflowing: [...document.querySelectorAll<HTMLElement>('[data-fit]')]
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => el.dataset.fit),
  }));
  expect(m.sh).toBeLessThanOrEqual(m.h);
  expect(m.sw).toBeLessThanOrEqual(m.w);
  expect(m.overflowing).toEqual([]);
}

test('root and the old dashboard land on the start screen with a greeting and both journeys', async ({ page }) => {
  for (const path of ['/', '/kiosk/home']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/kiosk$/);
  }
  const h1 = await page.getByRole('heading', { level: 1 }).textContent();
  expect(GREETINGS).toContain(h1?.trim());
  await expect(page.getByRole('link', { name: en.kiosk.home.checkIn })).toHaveCount(2); // slab + sticker
  await expect(page.getByRole('link', { name: en.kiosk.home.checkOut })).toBeVisible();
});

test('the start screen never scrolls or overflows, in English and in Arabic', async ({ page }) => {
  await open(page);
  await expectNoScroll(page);
  await chooseLanguage(page, 'العربية');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expectNoScroll(page);
});

test('the language pill opens 16 languages; choosing one switches and closes the menu', async ({ page }) => {
  await open(page);
  const pill = page.getByRole('button', { name: en.common.language });
  await pill.click();
  await expect(pill).toHaveAttribute('aria-expanded', 'true');
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitemradio')).toHaveCount(16);
  for (const item of await menu.getByRole('menuitemradio').all()) await expect(item).toBeInViewport({ ratio: 1 });
  await expect(menu.getByRole('menuitemradio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
  await menu.getByRole('menuitemradio', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByRole('menu')).toBeHidden();
  await chooseLanguage(page, 'English');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('every service tile is a link to its screen', async ({ page }) => {
  await open(page);
  for (const key of ['services', 'playground', 'room']) {
    await expect(page.getByRole('link', { name: new RegExp(tiles[key]) })).toBeVisible();
  }
  await expect(page.getByRole('link', { name: new RegExp(tiles.discover) })).toHaveAttribute('href', '/kiosk/discover');
  await expect(page.getByRole('link', { name: new RegExp(tiles.transport) })).toHaveAttribute('href', '/kiosk/rides');
  await expect(page.getByRole('link', { name: new RegExp(tiles.ai) })).toHaveAttribute('href', '/kiosk/discover?mode=ask');
  await expect(page.getByRole('link', { name: new RegExp(tiles.bigBuns) })).toHaveAttribute('href', '/kiosk/big-buns');
});

test.describe('with a real upcoming event', () => {
  const title = '[e2e] Ticker night';
  test.afterEach(async () => {
    await getServiceClient().from('events').delete().eq('title', title);
  });

  test('the ticker and the Playground chip show it', async ({ page }) => {
    const starts = new Date(Date.now() + 2 * 3_600_000).toISOString();
    const { error } = await getServiceClient().from('events').insert({ title, starts_at: starts });
    expect(error).toBeNull();
    await open(page);
    await expect(page.getByRole('region', { name: s.tickerLabel })).toContainText(title);
    const chipTexts = Object.values(s.chip).map((c) => (c as string).split('{')[0].trim()).filter(Boolean);
    await expect(page.getByRole('link', { name: new RegExp(tiles.playground) })).toContainText(new RegExp(chipTexts.join('|')));
  });
});

test('the hero cycles through MoMo’s five photos and the Big Buns and Playground tiles use MoMo’s own', async ({ page }) => {
  await open(page);
  const hero = page.locator('[data-testid="hero-slides"] img');
  await expect(hero).toHaveCount(5);
  for (let i = 1; i <= 5; i++) await expect(hero.nth(i - 1)).toHaveAttribute('src', new RegExp(`momo-hero-${i}-960`));
  await expect(page.getByRole('link', { name: tiles.bigBuns }).locator('img')).toHaveAttribute('src', /momo-big-buns-960/);
  await expect(page.getByRole('link', { name: tiles.playground }).locator('img')).toHaveAttribute('src', /momo-playground-960/);
});

test('the top-left logo is MoMo’s script logo image', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('img', { name: "MoMo's" }).first()).toHaveAttribute('src', /momo-logo-cream/);
});

test('photo credits list the four stand-in photographers', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: s.photoCredits }).click();
  const sheet = page.getByRole('dialog', { name: s.photoCredits });
  for (const author of ['BaonguyenCaravelas', 'Jpatokal', 'Kelly Sikkema', 'Bigbug21']) {
    await expect(sheet).toContainText(author);
  }
});

test('every visible control on the start screen is at least 56 px tall', async ({ page }) => {
  await open(page);
  for (const el of await page.locator('main a:visible, main button:visible, header a:visible, header button:visible').all()) {
    const box = await el.boundingBox();
    expect(Math.round(box?.height ?? 0), (await el.getAttribute('aria-label')) ?? (await el.textContent()) ?? '').toBeGreaterThanOrEqual(56);
  }
});

test('with reduced motion no animation keeps looping', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.waitForTimeout(800);
  const looping = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity)
        .map((a) => (a as CSSAnimation).animationName ?? 'anim'),
  );
  expect(looping).toEqual([]);
});

test('the tile grid fills the screen down to the footer', async ({ page }) => {
  await open(page);
  const gap = await page.evaluate(() => {
    const grid = document.querySelector('[data-testid="tile-grid"]')!.getBoundingClientRect();
    const foot = document.querySelector('footer')!.getBoundingClientRect();
    return foot.top - grid.bottom;
  });
  expect(gap).toBeLessThanOrEqual(40);
});
