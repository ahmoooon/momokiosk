import type { EventAvailability } from '../rules/event-form.ts';
import { DEFAULT_EVENT_MS, isEventEnded } from '../rules/events.ts';
import { getServiceClient } from './client.ts';

/** A Playground event as the kiosk, room page and staff screens show it (M2 spec §6.3). */
export type HotelEvent = {
  id: string;
  title: string;
  description: string;
  venue: string;
  startsAt: string;
  endsAt: string | null;
  feeMyr: number | null;
  requirements: string | null;
  registrationUrl: string | null;
  availability: EventAvailability;
  isSample: boolean;
};

export const EVENT_COLUMNS =
  'id, title, description, venue, starts_at, ends_at, fee_myr, requirements, registration_url, availability, is_sample';

export type EventRow = {
  id: string;
  title: string;
  description: string;
  venue: string;
  starts_at: string;
  ends_at: string | null;
  fee_myr: number | null;
  requirements: string | null;
  registration_url: string | null;
  availability: string;
  is_sample: boolean;
};

export function toHotelEvent(row: EventRow): HotelEvent {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    venue: row.venue,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    feeMyr: row.fee_myr === null ? null : Number(row.fee_myr),
    requirements: row.requirements,
    registrationUrl: row.registration_url,
    availability: row.availability as EventAvailability,
    isSample: row.is_sample,
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Events that haven't ended yet, soonest first (an event without an end lasts DEFAULT_EVENT_MS). */
export async function listUpcomingEvents(now: Date): Promise<HotelEvent[]> {
  const nowIso = now.toISOString();
  const openEndedSince = new Date(now.getTime() - DEFAULT_EVENT_MS).toISOString();
  const { data, error } = await getServiceClient()
    .from('events')
    .select(EVENT_COLUMNS)
    .or(`ends_at.gt.${nowIso},and(ends_at.is.null,starts_at.gt.${openEndedSince})`)
    .order('starts_at');
  if (error) throw new Error(`event list failed: ${error.code}`);
  return data.map(toHotelEvent).filter((e) => !isEventEnded(e, now));
}

/** One event by id; null when it doesn't exist (or the id isn't a UUID). */
export async function getEvent(id: string): Promise<HotelEvent | null> {
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await getServiceClient().from('events').select(EVENT_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw new Error(`event read failed: ${error.code}`);
  return data ? toHotelEvent(data) : null;
}
