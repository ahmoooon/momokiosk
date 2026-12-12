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
