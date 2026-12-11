import { describe, expect, it } from 'vitest';
import {
  BOOKING_ID_ALPHABET,
  BOOKING_ID_REGEX,
  generateBookingId,
  normaliseBookingId,
  seedBookingId,
} from '../../lib/ids/booking-id.ts';

describe('booking IDs', () => {
  it('generates IDs in the MOMO-XXXX-XXXX format from the alphabet', () => {
    for (let i = 0; i < 1000; i++) {
      const id = generateBookingId();
      expect(id).toMatch(BOOKING_ID_REGEX);
      for (const ch of id.slice(5).replace('-', '')) expect(BOOKING_ID_ALPHABET).toContain(ch);
    }
  });
  it('derives seed IDs deterministically per secret', () => {
    expect(seedBookingId('s', 1)).toBe(seedBookingId('s', 1));
    expect(seedBookingId('s', 1)).not.toBe(seedBookingId('t', 1));
    expect(seedBookingId('s', 1)).toMatch(BOOKING_ID_REGEX);
  });
  it('normalises spacing, case and missing dashes', () => {
    expect(normaliseBookingId(' momo abcd 2345 ')).toBe('MOMO-ABCD-2345');
    expect(normaliseBookingId('MOMOABCD2345')).toBe('MOMO-ABCD-2345');
  });
  it('rejects characters outside the alphabet and empty input', () => {
    expect(normaliseBookingId('MOMO-ABC0-2345')).toBeNull();
    expect(normaliseBookingId('')).toBeNull();
  });
});
