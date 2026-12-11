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
