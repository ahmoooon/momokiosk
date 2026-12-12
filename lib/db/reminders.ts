import { getServiceClient } from './client.ts';
import { EVENT_COLUMNS, toHotelEvent, type EventRow, type HotelEvent } from './events.ts';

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
