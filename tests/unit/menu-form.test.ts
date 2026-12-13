import { describe, expect, it } from 'vitest';
import { validateMenuItem, validateSettings } from '../../lib/rules/menu-form.ts';

const good = {
  category: 'burgers',
  name: 'Classic Beef',
  description: 'grilled beef · american cheese',
  priceMyr: 25,
  vegetarian: false,
  counterOnly: false,
  photoUrl: '/menu/classic-beef.jpg',
};

describe('validateMenuItem', () => {
  it('accepts a valid item and trims text', () => {
    expect(validateMenuItem({ ...good, name: '  Classic Beef  ' })).toEqual({ ok: true, value: good });
  });
  it('accepts no photo and an empty description', () => {
    expect(validateMenuItem({ ...good, photoUrl: null, description: '' }).ok).toBe(true);
  });
  it.each([
    ['name of 81 characters', { name: 'x'.repeat(81) }, 'name'],
    ['empty name', { name: '   ' }, 'name'],
    ['description over 300', { description: 'x'.repeat(301) }, 'description'],
    ['price with 3 decimals', { priceMyr: 12.345 }, 'price'],
    ['negative price', { priceMyr: -1 }, 'price'],
    ['unknown category', { category: 'pizza' }, 'category'],
    ['photo that is not bundled', { photoUrl: 'https://example.com/x.jpg' }, 'photo'],
    ['photo path outside the menu photos', { photoUrl: '/menu/../secret.jpg' }, 'photo'],
  ])('refuses %s', (_label, patch, reason) => {
    expect(validateMenuItem({ ...good, ...patch })).toEqual({ ok: false, reason });
  });
  it('refuses a missing field', () => {
    const rest: Partial<typeof good> = { ...good };
    delete rest.priceMyr;
    expect(validateMenuItem(rest).ok).toBe(false);
  });
});

describe('validateSettings', () => {
  const s = { opensAt: '12:00', closesAt: '22:30', promo: 'Lunch deal' };
  it('accepts valid hours and promotion', () => expect(validateSettings(s)).toEqual({ ok: true, value: s }));
  it('refuses closing before opening', () => {
    expect(validateSettings({ ...s, closesAt: '11:00' })).toEqual({ ok: false, reason: 'hours' });
  });
  it('refuses closing at the opening time', () => {
    expect(validateSettings({ ...s, closesAt: '12:00' })).toEqual({ ok: false, reason: 'hours' });
  });
  it.each(['25:00', '12:60', '9:00', 'noon'])('refuses the time %s', (t) => {
    expect(validateSettings({ ...s, opensAt: t })).toEqual({ ok: false, reason: 'time' });
  });
  it('refuses a promotion over 200 characters', () => {
    expect(validateSettings({ ...s, promo: 'x'.repeat(201) })).toEqual({ ok: false, reason: 'promo' });
  });
});
