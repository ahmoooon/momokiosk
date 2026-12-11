import { describe, expect, it } from 'vitest';
import { addDays, klToday } from '../../lib/time.ts';
import { firstName, validateStay } from '../../lib/db/stay-rules.ts';

// 00:30 KL on 7 Dec is still 6 Dec in UTC: "today" must be the KL date.
const today = klToday(new Date('2026-12-06T16:30:00Z'));

describe('stay validation', () => {
  it('uses the KL date for today', () => expect(today).toBe('2026-12-07'));
  it('accepts a valid stay', () => {
    expect(validateStay({ arrival: '2026-12-07', departure: '2026-12-08', guests: 2 }, today, 2)).toBeNull();
  });
  it('rejects arrival in the past', () => {
    expect(validateStay({ arrival: '2026-12-06', departure: '2026-12-08', guests: 1 }, today)).toBe('arrival_past');
  });
  it('rejects departure not after arrival', () => {
    expect(validateStay({ arrival: '2026-12-08', departure: '2026-12-08', guests: 1 }, today)).toBe(
      'departure_before_arrival',
    );
  });
  it('rejects more than 14 nights', () => {
    expect(validateStay({ arrival: today, departure: addDays(today, 15), guests: 1 }, today)).toBe('too_long');
  });
  it('rejects arrival more than 365 days ahead', () => {
    const arrival = addDays(today, 366);
    expect(validateStay({ arrival, departure: addDays(arrival, 1), guests: 1 }, today)).toBe('too_far');
  });
  it('rejects guest counts outside 1…capacity', () => {
    expect(validateStay({ arrival: today, departure: addDays(today, 1), guests: 3 }, today, 2)).toBe('invalid_guests');
    expect(validateStay({ arrival: today, departure: addDays(today, 1), guests: 0 }, today, 2)).toBe('invalid_guests');
  });
  it('extracts a first name', () => expect(firstName('  Aisha  Rahman ')).toBe('Aisha'));
});
