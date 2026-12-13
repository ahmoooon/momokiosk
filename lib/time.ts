/** Hotel-local calendar helpers. Dates are plain `YYYY-MM-DD` strings. */
export const KL_TZ = 'Asia/Kuala_Lumpur';

const klDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: KL_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's calendar date in Kuala Lumpur. */
export function klToday(now: Date = new Date()): string {
  return klDateFormat.format(now);
}

function toUtcMs(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(date: string, n: number): string {
  return new Date(toUtcMs(date) + n * 86_400_000).toISOString().slice(0, 10);
}

export function nightsBetween(arrival: string, departure: string): number {
  return Math.round((toUtcMs(departure) - toUtcMs(arrival)) / 86_400_000);
}

export const KL_OFFSET_MS = 8 * 3_600_000; // Kuala Lumpur is UTC+8 all year (no DST).

/** `'YYYY-MM-DDTHH:MM'` in KL time (as typed into a datetime-local input) → UTC ISO string. */
export function klLocalToIso(local: string): string {
  const [date, time] = local.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, h, mi) - KL_OFFSET_MS).toISOString();
}

/** The next moment it is `hhmm` (`'HH:MM'`) in Kuala Lumpur after `now`: today if still ahead, else tomorrow. */
export function nextKlTime(now: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const kl = new Date(now.getTime() + KL_OFFSET_MS);
  let t = Date.UTC(kl.getUTCFullYear(), kl.getUTCMonth(), kl.getUTCDate(), h, m) - KL_OFFSET_MS;
  if (t <= now.getTime()) t += 86_400_000;
  return new Date(t);
}

/** UTC ISO string → `'YYYY-MM-DDTHH:MM'` in KL time (for a datetime-local input). */
export function isoToKlLocal(iso: string): string {
  return new Date(new Date(iso).getTime() + KL_OFFSET_MS).toISOString().slice(0, 16);
}
