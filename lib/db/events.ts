import type { EventAvailability, EventInput } from '../rules/event-form.ts';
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

// Staff event management (M2 spec §6.6) -------------------------------------------

function toEventRow(input: EventInput) {
  return {
    title: input.title,
    description: input.description,
    venue: input.venue,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    fee_myr: input.feeMyr,
    requirements: input.requirements,
    registration_url: input.registrationUrl,
    availability: input.availability,
  };
}

/** All events for staff: upcoming soonest first, past most recent first. */
export async function listEventsForStaff(now: Date): Promise<{ upcoming: HotelEvent[]; past: HotelEvent[] }> {
  const { data, error } = await getServiceClient().from('events').select(EVENT_COLUMNS).order('starts_at');
  if (error) throw new Error(`staff event list failed: ${error.code}`);
  const events = data.map(toHotelEvent);
  return {
    upcoming: events.filter((e) => !isEventEnded(e, now)),
    past: events.filter((e) => isEventEnded(e, now)).reverse(),
  };
}

/** Creates a staff event (never a sample) and returns its id. */
export async function createEvent(input: EventInput): Promise<string> {
  const { data, error } = await getServiceClient()
    .from('events')
    .insert({ ...toEventRow(input), is_sample: false })
    .select('id')
    .single();
  if (error) throw new Error(`event insert failed: ${error.code}`);
  return data.id;
}

/** Replaces an event's details; false when it no longer exists. */
export async function updateEvent(id: string, input: EventInput): Promise<boolean> {
  if (!UUID_RE.test(id)) return false;
  const { data, error } = await getServiceClient().from('events').update(toEventRow(input)).eq('id', id).select('id');
  if (error) throw new Error(`event update failed: ${error.code}`);
  return data.length > 0;
}

export async function countReminders(eventId: string): Promise<number> {
  if (!UUID_RE.test(eventId)) return 0;
  const { count, error } = await getServiceClient()
    .from('reminders')
    .select('id', { count: 'exact', head: true })
    .eq('event_id', eventId);
  if (error) throw new Error(`reminder count failed: ${error.code}`);
  return count ?? 0;
}

/** Deletes an event; its reminders go with it (on delete cascade). */
export async function deleteEvent(id: string): Promise<{ deleted: boolean; remindersRemoved: number }> {
  if (!UUID_RE.test(id)) return { deleted: false, remindersRemoved: 0 };
  const remindersRemoved = await countReminders(id);
  const { data, error } = await getServiceClient().from('events').delete().eq('id', id).select('id');
  if (error) throw new Error(`event delete failed: ${error.code}`);
  return data.length > 0 ? { deleted: true, remindersRemoved } : { deleted: false, remindersRemoved: 0 };
}
