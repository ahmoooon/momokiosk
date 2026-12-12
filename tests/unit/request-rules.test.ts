import { describe, expect, it } from 'vitest';
import { MAX_OPEN_REQUESTS, NOTES_MAX, REQUEST_CATEGORIES, REQUEST_ITEMS, validateRequest } from '../../lib/rules/requests.ts';

describe('request rules', () => {
  it('lists the six categories in order with the spec limits', () => {
    expect(REQUEST_CATEGORIES).toEqual(['towels', 'water', 'toiletries', 'housekeeping', 'maintenance', 'other']);
    expect(REQUEST_ITEMS.towels).toEqual({ quantity: { min: 1, max: 4, default: 2 }, notesRequired: false });
    expect(REQUEST_ITEMS.water).toEqual({ quantity: { min: 1, max: 6, default: 2 }, notesRequired: false });
    expect(REQUEST_ITEMS.toiletries).toEqual({ quantity: { min: 1, max: 4, default: 1 }, notesRequired: false });
    expect(REQUEST_ITEMS.housekeeping).toEqual({ quantity: null, notesRequired: false });
    expect(REQUEST_ITEMS.maintenance).toEqual({ quantity: null, notesRequired: true });
    expect(REQUEST_ITEMS.other).toEqual({ quantity: null, notesRequired: true });
    expect([NOTES_MAX, MAX_OPEN_REQUESTS]).toEqual([300, 10]);
  });

  it('validates quantity only where it applies', () => {
    expect(validateRequest({ category: 'towels', quantity: 2 })).toEqual({ ok: true, value: { category: 'towels', quantity: 2, notes: null } });
    expect(validateRequest({ category: 'towels', quantity: 5 })).toEqual({ ok: false, reason: 'quantity' });
    expect(validateRequest({ category: 'towels', quantity: 0 })).toEqual({ ok: false, reason: 'quantity' });
    expect(validateRequest({ category: 'towels', quantity: 1.5 })).toEqual({ ok: false, reason: 'quantity' });
    expect(validateRequest({ category: 'towels' })).toEqual({ ok: false, reason: 'quantity' });
    expect(validateRequest({ category: 'water', quantity: 6 }).ok).toBe(true);
    expect(validateRequest({ category: 'housekeeping', quantity: 2 })).toEqual({ ok: false, reason: 'quantity' });
    expect(validateRequest({ category: 'housekeeping' })).toEqual({ ok: true, value: { category: 'housekeeping', quantity: null, notes: null } });
  });

  it('trims notes, requires them for maintenance and other, caps length', () => {
    expect(validateRequest({ category: 'maintenance', notes: '   ' })).toEqual({ ok: false, reason: 'notes_required' });
    expect(validateRequest({ category: 'other' })).toEqual({ ok: false, reason: 'notes_required' });
    expect(validateRequest({ category: 'other', notes: ' Extra pillow ' })).toEqual({
      ok: true,
      value: { category: 'other', quantity: null, notes: 'Extra pillow' },
    });
    expect(validateRequest({ category: 'other', notes: 'x'.repeat(300) }).ok).toBe(true);
    expect(validateRequest({ category: 'other', notes: 'x'.repeat(301) })).toEqual({ ok: false, reason: 'notes_too_long' });
    expect(validateRequest({ category: 'towels', quantity: 1, notes: '  ' })).toEqual({ ok: true, value: { category: 'towels', quantity: 1, notes: null } });
  });

  it('rejects unknown categories', () => {
    expect(validateRequest({ category: 'spa' })).toEqual({ ok: false, reason: 'category' });
    expect(validateRequest({ category: 'toString' })).toEqual({ ok: false, reason: 'category' });
  });
});
