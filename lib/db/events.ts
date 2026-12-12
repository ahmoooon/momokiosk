import type { EventAvailability } from '../rules/event-form.ts';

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
