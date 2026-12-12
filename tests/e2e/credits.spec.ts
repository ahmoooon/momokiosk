import { expect, test } from '@playwright/test';
import { PHOTO_LIST } from '../../lib/photos.ts';

test('the credits page names every photographer, links the source and the licence', async ({ page }) => {
  await page.goto('/credits');
  const items = page.getByRole('listitem');
  await expect(items).toHaveCount(PHOTO_LIST.length);
  for (const p of PHOTO_LIST) {
    const item = items.filter({ hasText: p.author });
    await expect(item.getByRole('link', { name: /source/i })).toHaveAttribute('href', p.sourceUrl);
    if (p.licenceUrl) await expect(item.getByRole('link', { name: p.licence })).toHaveAttribute('href', p.licenceUrl);
  }
});
