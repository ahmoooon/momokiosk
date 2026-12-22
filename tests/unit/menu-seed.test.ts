import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BIG_BUNS_SETTINGS_SEED, MENU_CATEGORIES, MENU_SEED } from '../../lib/db/menu-seed.ts';

const ALCOHOL = new Set(['beer', 'cocktails', 'xl_cocktails', 'wine', 'liquor']);
const byCode = (code: string) => {
  const item = MENU_SEED.find((i) => i.code === code);
  if (!item) throw new Error(`no seed item ${code}`);
  return item;
};

describe('Big Buns menu seed (MoMo’s published menu, March 2026)', () => {
  it('has unique codes', () => {
    const codes = MENU_SEED.map((i) => i.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('has 43 orderable items and 27 counter-only items', () => {
    expect(MENU_SEED.filter((i) => !i.counter_only)).toHaveLength(43);
    expect(MENU_SEED.filter((i) => i.counter_only)).toHaveLength(27);
    expect(MENU_SEED).toHaveLength(70);
  });

  it('makes exactly the alcohol counter-only', () => {
    for (const item of MENU_SEED) expect(item.counter_only, item.code).toBe(ALCOHOL.has(item.category));
  });

  it('uses only known categories, every category non-empty', () => {
    for (const item of MENU_SEED) expect(MENU_CATEGORIES).toContain(item.category);
    for (const c of MENU_CATEGORIES) expect(MENU_SEED.some((i) => i.category === c), c).toBe(true);
  });

  it.each([
    ['classic-beef', 25],
    ['beef-bacon', 28],
    ['smoked-duck-aglio-olio', 24],
    ['fries', 10],
    ['mocha', 14],
    ['momo-island', 95],
    ['el-molino-merlot-bottle', 120],
  ])('%s costs RM %d', (code, price) => {
    expect(byCode(code).price_myr).toBe(price);
  });

  it('tags exactly the (v) items as vegetarian', () => {
    const veg = MENU_SEED.filter((i) => i.dietary.includes('vegetarian')).map((i) => i.code);
    expect(veg.sort()).toEqual(
      ['kimchi', 'egg-mayo', 'garlic-mushroom', 'aglio-olio', 'mozzarella-sticks', 'onion-rings', 'spiced-fries', 'fries'].sort(),
    );
  });

  it('points every photo at a bundled file credited to MoMo’s menu', () => {
    const withPhoto = MENU_SEED.filter((i) => i.photo_url);
    expect(withPhoto.length).toBeGreaterThan(0);
    for (const item of withPhoto) {
      expect(existsSync(join(process.cwd(), 'public', item.photo_url!)), item.photo_url!).toBe(true);
      expect(item.photo_credit).toBe("Photo: MoMo's menu");
    }
    for (const item of MENU_SEED.filter((i) => !i.photo_url)) expect(item.photo_credit).toBeNull();
  });

  it('gives Egg Mayo and Garlic Mushroom their own photos', () => {
    expect(byCode('egg-mayo').photo_url).toBe('/menu/egg-mayo.jpg');
    expect(byCode('garlic-mushroom').photo_url).toBe('/menu/garlic-mushroom.jpg');
  });

  it('joins ingredients with " · " and keeps descriptions short', () => {
    expect(byCode('classic-beef').description).toBe('grilled beef · american cheese · lettuce · caramelised onions · gherkins');
    for (const item of MENU_SEED) {
      expect(item.description.length, item.code).toBeLessThanOrEqual(300);
      expect(item.description, item.code).not.toMatch(/ - /);
    }
  });

  it('sorts items within each category from 1', () => {
    for (const c of MENU_CATEGORIES) {
      const orders = MENU_SEED.filter((i) => i.category === c).map((i) => i.sort_order);
      expect(orders, c).toEqual(orders.map((_, n) => n + 1));
    }
  });

  it('seeds the published hours and promotion', () => {
    expect(BIG_BUNS_SETTINGS_SEED).toEqual({
      opens_at: '12:00',
      closes_at: '22:30',
      promo: 'Enjoy complimentary fries and a drink with every burger, toastie or hotdog order at lunch.',
    });
  });
});
