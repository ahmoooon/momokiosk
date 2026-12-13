import { MENU_CATEGORIES, MENU_PHOTOS, type MenuCategory } from '../db/menu-seed.ts';

/** Staff menu editor rules (M5 spec §5.4). Pure; used by the staff UI and the API. */
export type MenuItemInput = {
  category: MenuCategory;
  name: string;
  description: string;
  priceMyr: number;
  vegetarian: boolean;
  counterOnly: boolean;
  photoUrl: string | null;
};
export type MenuItemInvalidReason = 'input' | 'name' | 'description' | 'price' | 'category' | 'photo';

export const NAME_MAX = 80;
export const DESCRIPTION_MAX = 300;
export const PROMO_MAX = 200;

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Whole sen only: 12.34 is fine, 12.345 is not. */
const isMoney = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100_000 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

export function validateMenuItem(input: unknown): { ok: true; value: MenuItemInput } | { ok: false; reason: MenuItemInvalidReason } {
  if (!isObject(input)) return { ok: false, reason: 'input' };
  const { category, name, description, priceMyr, vegetarian, counterOnly, photoUrl } = input;
  if (typeof name !== 'string' || typeof description !== 'string' || typeof vegetarian !== 'boolean' || typeof counterOnly !== 'boolean') {
    return { ok: false, reason: 'input' };
  }
  if (priceMyr === undefined || (photoUrl !== null && typeof photoUrl !== 'string')) return { ok: false, reason: 'input' };
  const n = name.trim();
  if (n.length < 1 || n.length > NAME_MAX) return { ok: false, reason: 'name' };
  const d = description.trim();
  if (d.length > DESCRIPTION_MAX) return { ok: false, reason: 'description' };
  if (!isMoney(priceMyr)) return { ok: false, reason: 'price' };
  if (typeof category !== 'string' || !(MENU_CATEGORIES as readonly string[]).includes(category)) return { ok: false, reason: 'category' };
  if (photoUrl !== null && !MENU_PHOTOS.includes(photoUrl as string)) return { ok: false, reason: 'photo' };
  return {
    ok: true,
    value: { category: category as MenuCategory, name: n, description: d, priceMyr, vegetarian, counterOnly, photoUrl: (photoUrl as string | null) ?? null },
  };
}

export type BigBunsSettingsInput = { opensAt: string; closesAt: string; promo: string };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validateSettings(
  input: unknown,
): { ok: true; value: BigBunsSettingsInput } | { ok: false; reason: 'input' | 'time' | 'hours' | 'promo' } {
  if (!isObject(input)) return { ok: false, reason: 'input' };
  const { opensAt, closesAt, promo } = input;
  if (typeof opensAt !== 'string' || typeof closesAt !== 'string' || typeof promo !== 'string') return { ok: false, reason: 'input' };
  if (!TIME.test(opensAt) || !TIME.test(closesAt)) return { ok: false, reason: 'time' };
  if (closesAt <= opensAt) return { ok: false, reason: 'hours' };
  const p = promo.trim();
  if (p.length > PROMO_MAX) return { ok: false, reason: 'promo' };
  return { ok: true, value: { opensAt, closesAt, promo: p } };
}
