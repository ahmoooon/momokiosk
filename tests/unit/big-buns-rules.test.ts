import { describe, expect, it } from 'vitest';
import { orderNextStatuses } from '../../lib/db/status.ts';
import { MAX_ITEMS, MAX_PER_ITEM, basketTotal, isOpenAt, nextOpening, nextPickup, validateBasket } from '../../lib/rules/big-buns.ts';
import { klLocalToIso } from '../../lib/time.ts';

const hours = { opensAt: '12:00', closesAt: '22:30' };
const kl = (local: string) => new Date(klLocalToIso(local));

describe('isOpenAt (Kuala Lumpur time)', () => {
  it.each([
    ['2026-12-13T12:00', true],
    ['2026-12-13T22:29', true],
    ['2026-12-13T11:59', false],
    ['2026-12-13T22:30', false],
    ['2026-12-14T02:00', false],
  ])('%s → %s', (local, open) => expect(isOpenAt(hours, kl(local))).toBe(open));

  it('reads seconds-precision times from the database the same way', () => {
    expect(isOpenAt({ opensAt: '12:00:00', closesAt: '22:30:00' }, kl('2026-12-13T22:29'))).toBe(true);
  });
});

it('nextOpening gives the opening time as HH:MM', () => {
  expect(nextOpening(hours, kl('2026-12-13T23:00'))).toBe('12:00');
  expect(nextOpening({ opensAt: '03:00:00', closesAt: '03:01:00' }, kl('2026-12-13T10:00'))).toBe('03:00');
});

describe('validateBasket', () => {
  it('merges lines for the same item', () => {
    expect(validateBasket([{ itemId: 'a', quantity: 2 }, { itemId: 'a', quantity: 3 }, { itemId: 'b', quantity: 1 }])).toEqual({
      ok: true,
      lines: [{ itemId: 'a', quantity: 5 }, { itemId: 'b', quantity: 1 }],
    });
  });
  it('refuses an empty basket', () => expect(validateBasket([])).toEqual({ ok: false, reason: 'empty' }));
  it(`refuses more than ${MAX_PER_ITEM} of one item`, () => {
    expect(validateBasket([{ itemId: 'a', quantity: 6 }, { itemId: 'a', quantity: 5 }])).toEqual({ ok: false, reason: 'too_many' });
  });
  it(`refuses more than ${MAX_ITEMS} items in all`, () => {
    const lines = ['a', 'b', 'c'].map((itemId) => ({ itemId, quantity: 7 }));
    expect(validateBasket(lines)).toEqual({ ok: false, reason: 'too_many' });
  });
  it.each([0, -1, 1.5])('refuses quantity %s', (q) => {
    expect(validateBasket([{ itemId: 'a', quantity: q }])).toEqual({ ok: false, reason: 'bad_quantity' });
  });
  it('has the agreed limits', () => expect([MAX_PER_ITEM, MAX_ITEMS]).toEqual([10, 20]));
});

it('basketTotal adds price × quantity to 2 decimals', () => {
  const prices = new Map([['beef', 25], ['chicken', 22], ['x', 0.1]]);
  expect(basketTotal([{ itemId: 'beef', quantity: 2 }, { itemId: 'chicken', quantity: 1 }], prices)).toBe(72);
  expect(basketTotal([{ itemId: 'x', quantity: 3 }], prices)).toBe(0.3);
});

describe('nextPickup', () => {
  it('counts up within a KL day', () => {
    expect(nextPickup({ day: '2026-12-13', seq: 41 }, '2026-12-13')).toEqual({ day: '2026-12-13', seq: 42 });
  });
  it('resets on a new KL day', () => {
    expect(nextPickup({ day: '2026-12-13', seq: 41 }, '2026-12-14')).toEqual({ day: '2026-12-14', seq: 1 });
    expect(nextPickup({ day: null, seq: 0 }, '2026-12-14')).toEqual({ day: '2026-12-14', seq: 1 });
  });
});

describe('orderNextStatuses', () => {
  it.each([
    ['pending', 'room', ['in_progress', 'cancelled']],
    ['in_progress', 'room', ['completed', 'cancelled']],
    ['in_progress', 'pickup', ['ready_for_pickup', 'cancelled']],
    ['ready_for_pickup', 'pickup', ['completed', 'cancelled']],
    ['completed', 'pickup', []],
    ['cancelled', 'room', []],
  ] as const)('%s (%s) → %j', (status, fulfilment, next) => {
    expect(orderNextStatuses(status, fulfilment)).toEqual(next);
  });
});
