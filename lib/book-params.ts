import { z } from 'zod';

/** Stay parameters carried in /book URLs between steps. */
export const stayParamsSchema = z.object({
  arrival: z.iso.date(),
  departure: z.iso.date(),
  guests: z.coerce.number().int().min(1).max(12),
});

export type StayParams = z.infer<typeof stayParamsSchema>;

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseStayParams(sp: SearchParams): StayParams | null {
  const parsed = stayParamsSchema.safeParse({
    arrival: first(sp.arrival),
    departure: first(sp.departure),
    guests: first(sp.guests),
  });
  return parsed.success ? parsed.data : null;
}

export function stayQuery(p: StayParams, extra: Record<string, string> = {}): string {
  return new URLSearchParams({ arrival: p.arrival, departure: p.departure, guests: String(p.guests), ...extra }).toString();
}

export function param(sp: SearchParams, key: string): string | undefined {
  return first(sp[key]);
}
