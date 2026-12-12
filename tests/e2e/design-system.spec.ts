import { expect, test } from '@playwright/test';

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
