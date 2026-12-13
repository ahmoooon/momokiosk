import { KL_OFFSET_MS } from '../time.ts';

/** Big Buns ordering rules (M5 spec §5.2–5.3). Times are Kuala Lumpur 'HH:MM' (seconds ignored). */
export type BigBunsHours = { opensAt: string; closesAt: string };
export type BasketLine = { itemId: string; quantity: number };

export const MAX_PER_ITEM = 10;
export const MAX_ITEMS = 20;

const hhmm = (t: string) => t.slice(0, 5);
const minutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

/** Ordering is allowed when opens_at <= KL time < closes_at. */
export function isOpenAt(hours: BigBunsHours, now: Date): boolean {
  const kl = new Date(now.getTime() + KL_OFFSET_MS);
  const t = kl.getUTCHours() * 60 + kl.getUTCMinutes();
  return t >= minutes(hours.opensAt) && t < minutes(hours.closesAt);
}

/** Opening time to show while closed (Big Buns opens at the same time every day). */
export function nextOpening(hours: BigBunsHours, _now: Date): string {
  return hhmm(hours.opensAt);
}

export function validateBasket(
  lines: BasketLine[],
): { ok: true; lines: BasketLine[] } | { ok: false; reason: 'empty' | 'too_many' | 'bad_quantity' } {
  if (lines.length === 0) return { ok: false, reason: 'empty' };
  if (lines.some((l) => !Number.isInteger(l.quantity) || l.quantity < 1)) return { ok: false, reason: 'bad_quantity' };
  const merged = new Map<string, number>();
  for (const l of lines) merged.set(l.itemId, (merged.get(l.itemId) ?? 0) + l.quantity);
  const out = [...merged].map(([itemId, quantity]) => ({ itemId, quantity }));
  if (out.some((l) => l.quantity > MAX_PER_ITEM) || out.reduce((n, l) => n + l.quantity, 0) > MAX_ITEMS) {
    return { ok: false, reason: 'too_many' };
  }
  return { ok: true, lines: out };
}

/** Sum in sen to avoid float drift, back to ringgit with 2 decimals. */
export function basketTotal(lines: BasketLine[], prices: Map<string, number>): number {
  const sen = lines.reduce((n, l) => n + Math.round((prices.get(l.itemId) ?? 0) * 100) * l.quantity, 0);
  return sen / 100;
}

/** Pickup numbers restart at 1 each KL day (mirrors place_order). */
export function nextPickup(state: { day: string | null; seq: number }, klDay: string): { day: string; seq: number } {
  return { day: klDay, seq: state.day === klDay ? state.seq + 1 : 1 };
}
