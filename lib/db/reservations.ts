import { generateToken } from '../ids/tokens.ts';
import { nightsBetween } from '../time.ts';
import { getServiceClient } from './client.ts';
import {
  checkInEligibility,
  type CheckInEligibility,
  type CheckOutEligibility,
  type ReservationStatus,
} from './status.ts';
import { firstName } from './stay-rules.ts';

export type ReservationRecord = {
  id: string;
  status: ReservationStatus;
  arrival: string;
  departure: string;
  guestName: string;
  bookingId: string;
  roomNumber: string;
  roomTypeName: string;
  checkinSessionId: string | null;
  roomToken: string | null;
};

export type StaySummary = {
  bookingId: string;
  firstName: string;
  arrival: string;
  departure: string;
  nights: number;
  roomTypeName: string;
  status: ReservationStatus;
};

const RECORD_COLUMNS =
  'id, status, arrival, departure, guest_name, guest_email, booking_id, checkin_session_id, room_token, rooms(number), room_types(name)';

type RecordRow = {
  id: string;
  status: string;
  arrival: string;
  departure: string;
  guest_name: string;
  guest_email: string;
  booking_id: string;
  checkin_session_id: string | null;
  room_token: string | null;
  rooms: { number: string } | null;
  room_types: { name: string } | null;
};

function toRecord(row: RecordRow): ReservationRecord {
  return {
    id: row.id,
    status: row.status as ReservationStatus,
    arrival: row.arrival,
    departure: row.departure,
    guestName: row.guest_name,
    bookingId: row.booking_id,
    roomNumber: row.rooms?.number ?? '',
    roomTypeName: row.room_types?.name ?? '',
    checkinSessionId: row.checkin_session_id,
    roomToken: row.room_token,
  };
}

async function findOne(column: 'id' | 'qr_token' | 'room_token' | 'booking_id', value: string) {
  const { data, error } = await getServiceClient()
    .from('reservations')
    .select(RECORD_COLUMNS)
    .eq(column, value)
    .maybeSingle();
  if (error) {
    if (error.code === '22P02') return null; // malformed uuid
    throw new Error(`reservation lookup failed: ${error.code}`);
  }
  return (data as RecordRow | null) ?? null;
}

export async function findById(id: string): Promise<ReservationRecord | null> {
  const row = await findOne('id', id);
  return row ? toRecord(row) : null;
}

export async function findByQrToken(token: string): Promise<ReservationRecord | null> {
  const row = await findOne('qr_token', token);
  return row ? toRecord(row) : null;
}

export async function findByRoomToken(token: string): Promise<ReservationRecord | null> {
  const row = await findOne('room_token', token);
  return row ? toRecord(row) : null;
}

/** Booking ID must already be normalised. Email compared case-insensitively. */
export async function findByEmailAndBookingId(email: string, bookingId: string): Promise<ReservationRecord | null> {
  const row = await findOne('booking_id', bookingId);
  if (!row) return null;
  return row.guest_email.trim().toLowerCase() === email.trim().toLowerCase() ? toRecord(row) : null;
}

export function toStaySummary(r: ReservationRecord): StaySummary {
  return {
    bookingId: r.bookingId,
    firstName: firstName(r.guestName),
    arrival: r.arrival,
    departure: r.departure,
    nights: nightsBetween(r.arrival, r.departure),
    roomTypeName: r.roomTypeName,
    status: r.status,
  };
}

// Check-in ---------------------------------------------------------------------

export type CheckInResult =
  | { ok: true; roomNumber: string; roomToken: string; firstName: string }
  | { ok: false; error: Exclude<CheckInEligibility, 'ok'> | 'not_found' };

function storedSuccess(r: ReservationRecord, sessionId: string): CheckInResult | null {
  if (r.status === 'checked_in' && r.checkinSessionId === sessionId && r.roomToken) {
    return { ok: true, roomNumber: r.roomNumber, roomToken: r.roomToken, firstName: firstName(r.guestName) };
  }
  return null;
}

function failure(r: ReservationRecord, today: string): CheckInResult {
  const e = checkInEligibility(r, today);
  // 'ok' here means the row changed under us between read and write; report it as already checked in.
  return { ok: false, error: e === 'ok' ? 'already_checked_in' : e };
}

/**
 * Called only after the keycard simulation succeeds. Compare-and-set
 * confirmed → checked_in. A retry from the same kiosk session returns the
 * same success (covers a lost response).
 */
export async function completeCheckIn(reservationId: string, sessionId: string, today: string): Promise<CheckInResult> {
  const current = await findById(reservationId);
  if (!current) return { ok: false, error: 'not_found' };
  const again = storedSuccess(current, sessionId);
  if (again) return again;
  if (checkInEligibility(current, today) !== 'ok') return failure(current, today);

  const { data, error } = await getServiceClient()
    .from('reservations')
    .update({
      status: 'checked_in',
      checked_in_at: new Date().toISOString(),
      checkin_session_id: sessionId,
      room_token: generateToken(),
    })
    .eq('id', reservationId)
    .eq('status', 'confirmed')
    .select(RECORD_COLUMNS);
  if (error) throw new Error(`check-in update failed: ${error.code}`);

  const updated = (data as RecordRow[])[0];
  if (updated) {
    const r = toRecord(updated);
    return { ok: true, roomNumber: r.roomNumber, roomToken: r.roomToken!, firstName: firstName(r.guestName) };
  }
  const reread = await findById(reservationId);
  if (!reread) return { ok: false, error: 'not_found' };
  return storedSuccess(reread, sessionId) ?? failure(reread, today);
}

// Check-out --------------------------------------------------------------------

export type CheckoutSummary = StaySummary & {
  roomNumber: string;
  lines: { name: string; amountMyr: number }[];
  balanceMyr: number;
};

export async function getCheckoutSummary(reservationId: string): Promise<CheckoutSummary | null> {
  const r = await findById(reservationId);
  if (!r) return null;
  const { data, error } = await getServiceClient()
    .from('orders')
    .select('total_myr, order_items(name_snapshot, unit_price_myr, quantity)')
    .eq('reservation_id', reservationId)
    .eq('payment', 'room_charge')
    .is('paid_at', null)
    .neq('status', 'cancelled')
    .order('created_at');
  if (error) throw new Error(`checkout summary failed: ${error.code}`);

  const lines: { name: string; amountMyr: number }[] = [];
  let balance = 0;
  for (const order of data) {
    balance += Number(order.total_myr);
    for (const item of order.order_items) {
      lines.push({ name: item.name_snapshot, amountMyr: Number(item.unit_price_myr) * item.quantity });
    }
  }
  return { ...toStaySummary(r), roomNumber: r.roomNumber, lines, balanceMyr: Math.round(balance * 100) / 100 };
}

export type CheckoutOutcome = 'ok' | Exclude<CheckOutEligibility, 'ok'> | 'payment_required' | 'not_found';

export async function completeCheckout(reservationId: string, sessionId: string, paid: boolean): Promise<CheckoutOutcome> {
  const { data, error } = await getServiceClient().rpc('checkout_reservation', {
    p_reservation_id: reservationId,
    p_session_id: sessionId,
    p_paid: paid,
  });
  if (error) throw new Error(`checkout_reservation failed: ${error.code}`);
  const result = data as { ok: boolean; error?: CheckoutOutcome };
  return result.ok ? 'ok' : (result.error ?? 'not_found');
}

// Staff ------------------------------------------------------------------------

export type StaffReservation = {
  id: string;
  bookingId: string;
  guestName: string;
  roomNumber: string;
  arrival: string;
  departure: string;
  guests: number;
  status: ReservationStatus;
  updatedAt: string;
};

export async function listReservations(): Promise<StaffReservation[]> {
  const { data, error } = await getServiceClient()
    .from('reservations')
    .select('id, booking_id, guest_name, arrival, departure, guests, status, updated_at, rooms(number)')
    .order('arrival')
    .order('booking_id');
  if (error) throw new Error(`listReservations failed: ${error.code}`);
  return data.map((row) => ({
    id: row.id,
    bookingId: row.booking_id,
    guestName: row.guest_name,
    roomNumber: row.rooms?.number ?? '',
    arrival: row.arrival,
    departure: row.departure,
    guests: row.guests,
    status: row.status as ReservationStatus,
    updatedAt: row.updated_at,
  }));
}

// Booking confirmation -----------------------------------------------------------

export type BookingConfirmation = {
  bookingId: string;
  qrToken: string;
  guestName: string;
  guestEmail: string;
  roomNumber: string;
  roomTypeName: string;
  arrival: string;
  departure: string;
  guests: number;
  nights: number;
  roomTotalMyr: number;
};

export async function getConfirmation(reservationId: string): Promise<BookingConfirmation | null> {
  const { data, error } = await getServiceClient()
    .from('reservations')
    .select('booking_id, qr_token, guest_name, guest_email, arrival, departure, guests, room_total_myr, rooms(number), room_types(name)')
    .eq('id', reservationId)
    .maybeSingle();
  if (error) {
    if (error.code === '22P02') return null;
    throw new Error(`getConfirmation failed: ${error.code}`);
  }
  if (!data) return null;
  return {
    bookingId: data.booking_id,
    qrToken: data.qr_token,
    guestName: data.guest_name,
    guestEmail: data.guest_email,
    roomNumber: data.rooms?.number ?? '',
    roomTypeName: data.room_types?.name ?? '',
    arrival: data.arrival,
    departure: data.departure,
    guests: data.guests,
    nights: nightsBetween(data.arrival, data.departure),
    roomTotalMyr: Number(data.room_total_myr),
  };
}
