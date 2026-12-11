import { z } from 'zod';
import { generateBookingId } from '../ids/booking-id.ts';
import { generateToken } from '../ids/tokens.ts';
import { klToday, nightsBetween } from '../time.ts';
import { getServiceClient } from './client.ts';
import { validateStay, type StayError } from './stay-rules.ts';

export type RoomTypeOffer = {
  id: string;
  code: string;
  name: string;
  description: string;
  capacity: number;
  demoRateMyr: number;
  amenities: string[];
};

export async function listRoomTypes(): Promise<RoomTypeOffer[]> {
  const { data, error } = await getServiceClient()
    .from('room_types')
    .select('id, code, name, description, capacity, demo_rate_myr, amenities')
    .order('sort_order');
  if (error) throw new Error(`listRoomTypes failed: ${error.code}`);
  return data.map((t) => ({
    id: t.id,
    code: t.code,
    name: t.name,
    description: t.description,
    capacity: t.capacity,
    demoRateMyr: Number(t.demo_rate_myr),
    amenities: t.amenities,
  }));
}

/** Rooms per type with no overlapping non-cancelled stay in [arrival, departure). */
export async function getAvailability(
  arrival: string,
  departure: string,
): Promise<(RoomTypeOffer & { available: number })[]> {
  const db = getServiceClient();
  const [types, rooms, busy] = await Promise.all([
    listRoomTypes(),
    db.from('rooms').select('id, room_type_id'),
    db
      .from('reservations')
      .select('room_id')
      .neq('status', 'cancelled')
      .lt('arrival', departure)
      .gt('departure', arrival),
  ]);
  if (rooms.error) throw new Error(`availability rooms failed: ${rooms.error.code}`);
  if (busy.error) throw new Error(`availability reservations failed: ${busy.error.code}`);
  const taken = new Set(busy.data.map((r) => r.room_id));
  return types.map((t) => ({
    ...t,
    available: rooms.data.filter((r) => r.room_type_id === t.id && !taken.has(r.id)).length,
  }));
}

export const bookingInputSchema = z.object({
  roomTypeId: z.uuid(),
  arrival: z.iso.date(),
  departure: z.iso.date(),
  guests: z.number().int(),
  guestName: z.string().trim().min(1).max(80),
  guestEmail: z.string().trim().max(254).pipe(z.email()),
});

export type BookingInput = z.infer<typeof bookingInputSchema>;

const MAX_ID_RETRIES = 5;

export async function createBooking(
  input: BookingInput,
): Promise<{ ok: true; reservationId: string } | { ok: false; error: 'no_availability' | StayError }> {
  const db = getServiceClient();
  const { data: type, error: typeError } = await db
    .from('room_types')
    .select('capacity, demo_rate_myr')
    .eq('id', input.roomTypeId)
    .maybeSingle();
  if (typeError) throw new Error(`createBooking type lookup failed: ${typeError.code}`);
  if (!type) return { ok: false, error: 'no_availability' };

  const stayError = validateStay(input, klToday(), type.capacity);
  if (stayError) return { ok: false, error: stayError };

  const roomTotal = Math.round(Number(type.demo_rate_myr) * nightsBetween(input.arrival, input.departure) * 100) / 100;

  for (let attempt = 0; attempt < MAX_ID_RETRIES; attempt++) {
    const { data, error } = await db.rpc('create_booking', {
      p_room_type_id: input.roomTypeId,
      p_arrival: input.arrival,
      p_departure: input.departure,
      p_guests: input.guests,
      p_guest_name: input.guestName,
      p_guest_email: input.guestEmail,
      p_booking_id: generateBookingId(),
      p_qr_token: generateToken(),
      p_room_total: roomTotal,
    });
    if (error) {
      if (error.code === '23505') continue; // booking ID / token collision: retry with fresh ones
      throw new Error(`create_booking failed: ${error.code}`);
    }
    const result = data as { ok: boolean; reservation_id?: string; error?: 'no_availability' | 'invalid_guests' };
    if (result.ok && result.reservation_id) return { ok: true, reservationId: result.reservation_id };
    return { ok: false, error: result.error ?? 'no_availability' };
  }
  throw new Error('create_booking failed: identifier collisions exhausted retries');
}
