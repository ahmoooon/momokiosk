import { KL_TZ } from '../time.ts';

/** Calendar dates are plain YYYY-MM-DD; format them at noon UTC so no timezone shifts the day. */
export function dayToDate(day: string): Date {
  return new Date(`${day}T12:00:00Z`);
}

export const DAY_FORMAT = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' } as const;

export const MONEY_FORMAT = { minimumFractionDigits: 2, maximumFractionDigits: 2 } as const;

/** An event's start, in hotel time: "Sat 13 Dec, 3:00 pm". */
export const EVENT_TIME_FORMAT = { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: KL_TZ } as const;
