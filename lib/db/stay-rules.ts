import { addDays, nightsBetween } from '../time.ts';

/** Booking limits (spec §6.4). */
export type StayError = 'arrival_past' | 'departure_before_arrival' | 'too_long' | 'too_far' | 'invalid_guests';

export const MAX_NIGHTS = 14;
export const MAX_DAYS_AHEAD = 365;

export function validateStay(
  s: { arrival: string; departure: string; guests: number },
  today: string,
  capacity?: number,
): StayError | null {
  if (s.arrival < today) return 'arrival_past';
  if (s.departure <= s.arrival) return 'departure_before_arrival';
  if (nightsBetween(s.arrival, s.departure) > MAX_NIGHTS) return 'too_long';
  if (s.arrival > addDays(today, MAX_DAYS_AHEAD)) return 'too_far';
  if (!Number.isInteger(s.guests) || s.guests < 1) return 'invalid_guests';
  if (capacity !== undefined && s.guests > capacity) return 'invalid_guests';
  return null;
}

export function firstName(full: string): string {
  return full.trim().split(/\s+/)[0] ?? '';
}
