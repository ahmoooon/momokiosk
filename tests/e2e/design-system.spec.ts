import { expect, test } from '@playwright/test';
import { en } from './helpers/staff.ts';

test('v4 base: cream page, Figtree text, Bricolage headings', async ({ page }) => {
  await page.goto('/kiosk/check-in');
  const body = await page.evaluate(() => {
    const b = getComputedStyle(document.body);
    const h1 = document.querySelector('h1');
    return { bg: b.backgroundColor, font: b.fontFamily, h1: h1 ? getComputedStyle(h1).fontFamily : '' };
  });
  expect(body.bg).toBe('rgb(255, 248, 236)');
  expect(body.font).toMatch(/Figtree/i);
  expect(body.h1).toMatch(/Bricolage/i);
});

test('kiosk primary button is chunky: 76 px tall, 3 px ink border, hard shadow', async ({ page }) => {
  await page.goto('/kiosk/check-in');
  const submit = page.getByRole('button', { name: en.kiosk.verify.submit });
  const css = await submit.evaluate((el) => {
    const s = getComputedStyle(el);
    return { h: el.getBoundingClientRect().height, border: s.borderTopWidth, shadow: s.boxShadow };
  });
  expect(css.h).toBeGreaterThanOrEqual(76);
  expect(css.border).toBe('3px');
  expect(css.shadow).not.toBe('none');
});

test('inner top bar: round 64 px Home and Back buttons', async ({ page }) => {
  await page.goto('/kiosk/services');
  await page.locator('[data-hydrated="true"]').waitFor();
  await page.getByRole('button', { name: en.kiosk.services.items.towels.label }).click();
  await page.getByRole('button', { name: en.kiosk.services.next }).click();
  for (const el of [page.getByRole('link', { name: en.common.home }), page.getByRole('button', { name: en.common.back })]) {
    const box = await el.boundingBox();
    expect(Math.round(box!.width)).toBe(64);
    expect(Math.round(box!.height)).toBe(64);
    await expect(el).toHaveCSS('border-radius', /999px|50%/);
  }
});

test('a tap right after a page slides in still lands', async ({ page }) => {
  await page.goto('/kiosk');
  await page.locator('[data-hydrated="true"]').waitFor();
  await page.getByRole('link', { name: new RegExp(en.kiosk.home.tiles.services) }).click();
  await page.waitForURL(/\/kiosk\/services$/);
  await page.getByRole('button', { name: en.kiosk.services.items.towels.label }).click({ timeout: 2000 });
  await expect(page.getByTestId('quantity')).toBeVisible();
});

test('a tap leaves the old screen at once, even while the next page is still on its way', async ({ page }) => {
  // Hold the full page response for 1.5 s; prefetches pass straight through.
  await page.route(
    (url) => url.pathname === '/kiosk/services',
    async (route) => {
      const h = route.request().headers();
      const prefetch = h['next-router-prefetch'] || h['next-router-segment-prefetch'];
      if (h.rsc && !prefetch) await new Promise((r) => setTimeout(r, 1500));
      await route.continue();
    },
  );
  await page.goto('/kiosk');
  await page.locator('[data-hydrated="true"]').waitFor();
  await page.waitForLoadState('networkidle');
  await page.getByRole('link', { name: new RegExp(en.kiosk.home.tiles.services) }).click();
  await expect(page.getByTestId('tile-grid')).toBeHidden({ timeout: 500 });
  await expect(page.getByRole('button', { name: en.kiosk.services.items.towels.label })).toBeVisible();
});

/** When the last one-shot animation on the page (or inside `scope`) ends, in ms; loops are ignored. */
function settleTime(page: import('@playwright/test').Page, scope?: string) {
  return page.evaluate((sel) => {
    const root = sel ? document.querySelector(sel) : document;
    const anims = sel ? (root as Element).getAnimations({ subtree: true }) : document.getAnimations();
    const ends = anims
      .map((a) => a.effect!.getComputedTiming())
      .filter((t) => t.iterations !== Infinity)
      .map((t) => Number(t.delay) + Number(t.activeDuration));
    return Math.max(0, ...ends);
  }, scope);
}

test('screens settle within 300 ms of arriving, forward and back to the start', async ({ page }) => {
  await page.goto('/kiosk/services');
  await page.locator('[data-hydrated="true"]').waitFor();
  await page.getByRole('link', { name: en.common.home }).click();
  await expect(page.getByTestId('tile-grid')).toBeVisible();
  expect(await settleTime(page)).toBeLessThanOrEqual(300);

  await page.getByRole('link', { name: new RegExp(en.kiosk.home.tiles.services) }).click();
  await expect(page.getByRole('button', { name: en.kiosk.services.items.towels.label })).toBeVisible();
  expect(await settleTime(page)).toBeLessThanOrEqual(300);
});

test('a start-screen sheet opens in one 300 ms move', async ({ page }) => {
  await page.goto('/kiosk');
  await page.locator('[data-hydrated="true"]').waitFor();
  await page.getByRole('button', { name: new RegExp(en.kiosk.home.tiles.transport) }).click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  expect(await settleTime(page, 'dialog[open]')).toBeLessThanOrEqual(300);
});
