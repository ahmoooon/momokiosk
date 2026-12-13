import { expect, test, type Page } from '@playwright/test';
import { LOCALES, LOCALE_META } from '../../lib/i18n/locales.ts';

// Every guest language renders (M7 spec §6): the right <html lang>, the pill shows the
// language's own name, and no raw ICU placeholder like "{room}" leaks onto the screen.

const PAGES = ['/kiosk', '/kiosk/check-in', '/kiosk/big-buns'];

async function useLocale(page: Page, value: string): Promise<void> {
  await page.context().addCookies([{ name: 'NEXT_LOCALE', value, url: 'http://localhost:3000' }]);
}

for (const locale of LOCALES) {
  test(`${locale}: lang, endonym and no raw placeholders`, async ({ page }) => {
    await useLocale(page, locale);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('html')).toHaveAttribute('dir', LOCALE_META[locale].dir);
      const text = await page.locator('body').innerText();
      expect(text, `${locale} ${path}`).not.toMatch(/\{[a-zA-Z]+\}/);
    }
    await page.goto('/kiosk/check-in');
    await expect(page.getByRole('button', { name: /.+/ }).filter({ hasText: LOCALE_META[locale].endonym }).first()).toBeVisible();
  });
}

test('an unknown language cookie falls back to English', async ({ page }) => {
  await useLocale(page, 'xx');
  await page.goto('/kiosk/check-in');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('seed dishes use the bundled Japanese, with the English name underneath', async ({ page }) => {
  await useLocale(page, 'ja');
  await page.goto('/kiosk/big-buns');
  const card = page.getByRole('listitem').filter({ hasText: 'クラシックビーフ' });
  await expect(card.getByRole('heading')).toContainText('クラシックビーフ');
  await expect(card.getByTestId('name-en')).toHaveText('Classic Beef');
  await expect(page.locator('body')).not.toContainText('[ja]');
});
