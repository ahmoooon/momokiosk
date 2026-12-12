import { addDays, klToday, KL_OFFSET_MS } from '../time.ts';

export type ChipKind = 'now' | 'tonight' | 'today' | 'tomorrow' | 'later';
type Timed = { startsAt: string; endsAt: string | null };

/** An event is over once its end passes, or once it starts when it has no end (same rule as listUpcomingEvents). */
const isOver = (e: Timed, now: number) => (e.endsAt ? Date.parse(e.endsAt) <= now : Date.parse(e.startsAt) <= now);

/** The Playground tile's live chip: when the next event happens, relative to KL today. */
export function eventChip(events: Timed[], now: Date): { kind: ChipKind; startsAt: string } | null {
  const t = now.getTime();
  const next = events.filter((e) => !isOver(e, t)).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  if (!next) return null;
  const start = Date.parse(next.startsAt);
  if (start <= t) return { kind: 'now', startsAt: next.startsAt };
  const local = new Date(start + KL_OFFSET_MS);
  const day = local.toISOString().slice(0, 10);
  const today = klToday(now);
  if (day === today) return { kind: local.getUTCHours() >= 17 ? 'tonight' : 'today', startsAt: next.startsAt };
  if (day === addDays(today, 1)) return { kind: 'tomorrow', startsAt: next.startsAt };
  return { kind: 'later', startsAt: next.startsAt };
}
