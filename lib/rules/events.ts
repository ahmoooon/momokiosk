/** Playground event timing rules (M2 spec §6.3–6.4). Pure. */
export const DEFAULT_EVENT_MS = 2 * 3_600_000;

type Timed = { startsAt: string; endsAt: string | null };

/** Events without an end time count as two hours long. */
export function eventEndsAt(e: Timed): Date {
  return e.endsAt ? new Date(e.endsAt) : new Date(new Date(e.startsAt).getTime() + DEFAULT_EVENT_MS);
}

export function isEventEnded(e: Timed, now: Date): boolean {
  return now.getTime() >= eventEndsAt(e).getTime();
}

export type Banner = { kind: 'minutes'; minutes: number } | { kind: 'hours'; hours: number } | { kind: 'later' } | { kind: 'now' };

/** Room page banner: minutes under 1 h, hours under 24 h, then a plain date; "now" while it runs; null once ended. */
export function bannerFor(e: Timed, now: Date): Banner | null {
  if (isEventEnded(e, now)) return null;
  const ms = new Date(e.startsAt).getTime() - now.getTime();
  if (ms <= 0) return { kind: 'now' };
  if (ms < 3_600_000) return { kind: 'minutes', minutes: Math.ceil(ms / 60_000) };
  if (ms < 24 * 3_600_000) return { kind: 'hours', hours: Math.floor(ms / 3_600_000) };
  return { kind: 'later' };
}

/** The earliest-starting event that hasn't ended, or null. */
export function pickBannerEvent<T extends Timed>(events: T[], now: Date): T | null {
  let best: T | null = null;
  for (const e of events) {
    if (isEventEnded(e, now)) continue;
    if (!best || new Date(e.startsAt).getTime() < new Date(best.startsAt).getTime()) best = e;
  }
  return best;
}
