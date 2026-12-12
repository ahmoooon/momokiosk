import { getServiceClient } from './client.ts';
import { isEventEnded } from '../rules/events.ts';
import { EVENT_COLUMNS, getEvent, toHotelEvent, type EventRow, type HotelEvent } from './events.ts';

/** A reminder a verified guest saved to their room page (not a booking). */
export type StayReminder = { id: string; event: HotelEvent };

export async function listRemindersForStay(reservationId: string): Promise<StayReminder[]> {
  const { data, error } = await getServiceClient()
    .from('reminders')
    .select(`id, events(${EVENT_COLUMNS})`)
    .eq('reservation_id', reservationId);
  if (error) throw new Error(`reminder list failed: ${error.code}`);
  return data
    .filter((r): r is typeof r & { events: EventRow } => r.events !== null)
    .map((r) => ({ id: r.id, event: toHotelEvent(r.events) }));
}

export type SaveReminderResult = 'saved' | 'already_saved' | 'event_ended' | 'not_found';

/** Saves a reminder for a stay; saving the same event twice is not an error. */
export async function saveReminder(reservationId: string, eventId: string, now: Date): Promise<SaveReminderResult> {
  const event = await getEvent(eventId);
  if (!event) return 'not_found';
  if (isEventEnded(event, now)) return 'event_ended';
  const { error } = await getServiceClient().from('reminders').insert({ reservation_id: reservationId, event_id: event.id });
  if (error?.code === '23505') return 'already_saved';
  // The event was deleted between the read and the insert.
  if (error?.code === '23503') return 'not_found';
  if (error) throw new Error(`reminder insert failed: ${error.code}`);
  return 'saved';
}
