import { describe, expect, it } from 'vitest';
import { addDays, isoToKlLocal, klLocalToIso, klToday, nightsBetween } from '../../lib/time.ts';

describe('KL time helpers', () => {
  it('rolls to the next KL date at 16:00 UTC', () => {
    expect(klToday(new Date('2026-12-06T16:30:00Z'))).toBe('2026-12-07');
    expect(klToday(new Date('2026-12-06T15:59:00Z'))).toBe('2026-12-06');
  });
  it('adds days across a year boundary', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('counts nights between two dates', () => {
    expect(nightsBetween('2026-12-07', '2026-12-09')).toBe(2);
  });
  it('converts KL local time to UTC and back', () => {
    expect(klLocalToIso('2026-12-12T18:30')).toBe('2026-12-12T10:30:00.000Z');
    expect(klLocalToIso('2026-12-12T03:15')).toBe('2026-12-11T19:15:00.000Z');
    expect(isoToKlLocal('2026-12-11T19:15:00.000Z')).toBe('2026-12-12T03:15');
  });
});
