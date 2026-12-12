import { describe, expect, it } from 'vitest';
import {
  ORDER_TRANSITIONS,
  REQUEST_TRANSITIONS,
  RESERVATION_TRANSITIONS,
  canTransition,
  checkInEligibility,
  checkOutEligibility,
  instayEligibility,
} from '../../lib/db/status.ts';
import en from '../../messages/en.json';

describe('status transitions', () => {
  it('allows only forward reservation moves', () => {
    expect(canTransition(RESERVATION_TRANSITIONS, 'confirmed', 'checked_in')).toBe(true);
    expect(canTransition(RESERVATION_TRANSITIONS, 'checked_in', 'confirmed')).toBe(false);
    expect(canTransition(RESERVATION_TRANSITIONS, 'checked_out', 'checked_in')).toBe(false);
    expect(canTransition(RESERVATION_TRANSITIONS, 'confirmed', 'cancelled')).toBe(true);
  });
  it('has ready_for_pickup for orders only', () => {
    expect(canTransition(ORDER_TRANSITIONS, 'in_progress', 'ready_for_pickup')).toBe(true);
    expect(
      canTransition(REQUEST_TRANSITIONS as Record<string, readonly string[]>, 'in_progress', 'ready_for_pickup'),
    ).toBe(false);
  });
});

describe('check-in eligibility (today 2026-12-07)', () => {
  const today = '2026-12-07';
  const cases = [
    ['confirmed', '2026-12-07', '2026-12-09', 'ok'],
    ['confirmed', '2026-12-08', '2026-12-10', 'arrival_future'],
    ['confirmed', '2026-12-05', '2026-12-07', 'departure_passed'],
    ['cancelled', '2026-12-07', '2026-12-09', 'cancelled'],
    ['checked_in', '2026-12-07', '2026-12-09', 'already_checked_in'],
    ['checked_out', '2026-12-05', '2026-12-07', 'checked_out'],
  ] as const;
  it.each(cases)('%s %s→%s is %s', (status, arrival, departure, expected) => {
    expect(checkInEligibility({ status, arrival, departure }, today)).toBe(expected);
  });
});

describe('check-out eligibility', () => {
  it('maps statuses to outcomes', () => {
    expect(checkOutEligibility({ status: 'checked_in' })).toBe('ok');
    expect(checkOutEligibility({ status: 'checked_out' })).toBe('already_checked_out');
    expect(checkOutEligibility({ status: 'confirmed' })).toBe('not_checked_in');
    expect(checkOutEligibility({ status: 'cancelled' })).toBe('cancelled');
  });
});

describe('instayEligibility', () => {
  it('allows only checked-in stays', () => {
    expect(instayEligibility({ status: 'checked_in' })).toBe('ok');
    expect(instayEligibility({ status: 'confirmed' })).toBe('not_checked_in');
    expect(instayEligibility({ status: 'checked_out' })).toBe('checked_out');
    expect(instayEligibility({ status: 'cancelled' })).toBe('cancelled');
  });
});

it('every reservation and request status has an English label', () => {
  const labels: Record<string, unknown> = en.common.status;
  for (const s of [...Object.keys(RESERVATION_TRANSITIONS), ...Object.keys(REQUEST_TRANSITIONS)]) {
    expect(labels[s], s).toBeTypeOf('string');
  }
});
