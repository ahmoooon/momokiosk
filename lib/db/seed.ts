import { missingEnvNames } from '../env.ts';
import { seedBookingId } from '../ids/booking-id.ts';
import { seedToken } from '../ids/tokens.ts';
import type { RequestCategory } from '../rules/requests.ts';
import { addDays, klLocalToIso, nightsBetween } from '../time.ts';
import { BIG_BUNS_SETTINGS_SEED, MENU_SEED, type SeedMenuItem } from './menu-seed.ts';
import type { ReservationStatus, WorkStatus } from './status.ts';

/**
 * Pure demo-seed builder (spec §6.13). Dates are relative to `today` (KL), IDs
 * and tokens derive from the secret, so the printed QR sheet survives Reset
 * demo. Demo Guest names/emails come from env at call time — never from git.
 */
export type DemoGuests = { a: { name: string; email: string }; b: { name: string; email: string } };

export function demoGuestsFromEnv(env: Record<string, string | undefined>): DemoGuests {
  const names = ['DEMO_GUEST_A_NAME', 'DEMO_GUEST_A_EMAIL', 'DEMO_GUEST_B_NAME', 'DEMO_GUEST_B_EMAIL'];
  const missing = missingEnvNames(env, names);
  if (missing.length > 0) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  return {
    a: { name: env.DEMO_GUEST_A_NAME!.trim(), email: env.DEMO_GUEST_A_EMAIL!.trim() },
    b: { name: env.DEMO_GUEST_B_NAME!.trim(), email: env.DEMO_GUEST_B_EMAIL!.trim() },
  };
}

export type SeedRoomType = {
  code: string;
  name: string;
  description: string;
  capacity: number;
  demo_rate_myr: number;
  amenities: string[];
  sort_order: number;
};
export type SeedRoom = { number: string; floor: number; room_type_code: string };
export type SeedReservation = {
  label: string;
  booking_id: string;
  qr_token: string;
  room_token: string | null;
  guest_name: string;
  guest_email: string;
  guests: number;
  room_type_code: string;
  room_number: string;
  arrival: string;
  departure: string;
  status: ReservationStatus;
  room_total_myr: number;
  checked_in_at: string | null;
  checked_out_at: string | null;
  cancelled_at: string | null;
};
export type SeedOrder = {
  order_number: string;
  booking_id: string;
  payment: 'room_charge';
  fulfilment: 'room';
  status: 'completed';
  total_myr: number;
  items: { name_snapshot: string; unit_price_myr: number; quantity: number }[];
};
export type SeedEvent = {
  title: string;
  description: string;
  venue: string;
  starts_at: string;
  ends_at: string | null;
  fee_myr: number | null;
  requirements: string | null;
  registration_url: string | null;
  availability: 'open' | 'limited' | 'full';
};
export type SeedRequest = {
  booking_id: string;
  category: RequestCategory;
  quantity: number | null;
  notes: string | null;
  status: WorkStatus;
};
export type Seed = {
  room_types: SeedRoomType[];
  rooms: SeedRoom[];
  reservations: SeedReservation[];
  orders: SeedOrder[];
  events: SeedEvent[];
  service_requests: SeedRequest[];
  menu_items: SeedMenuItem[];
  big_buns_settings: typeof BIG_BUNS_SETTINGS_SEED;
};

const ROOM_TYPES: SeedRoomType[] = [
  {
    code: 'queen',
    name: 'Queen Room (placeholder)',
    description: 'Placeholder description: one queen bed, city view. Awaiting approved copy.',
    capacity: 2,
    demo_rate_myr: 180,
    amenities: ['wifi', 'aircon', 'shower', 'tv'],
    sort_order: 1,
  },
  {
    code: 'twin',
    name: 'Twin Room (placeholder)',
    description: 'Placeholder description: two single beds. Awaiting approved copy.',
    capacity: 2,
    demo_rate_myr: 160,
    amenities: ['wifi', 'aircon', 'shower', 'tv'],
    sort_order: 2,
  },
  {
    code: 'family',
    name: 'Family Loft (placeholder)',
    description: 'Placeholder description: loft with a queen bed and two singles. Awaiting approved copy.',
    capacity: 4,
    demo_rate_myr: 320,
    amenities: ['wifi', 'aircon', 'shower', 'tv', 'kitchenette'],
    sort_order: 3,
  },
];

// Floors 1–2 and room 301–305/401 are split per the 10/6/4 counts.
function roomTypeFor(number: string): string {
  const floor = Number(number[0]);
  if (floor <= 2) return 'queen';
  if (floor === 3 || number === '401') return 'twin';
  return 'family';
}

const ROOMS: SeedRoom[] = [1, 2, 3, 4].flatMap((floor) =>
  [1, 2, 3, 4, 5].map((n) => {
    const number = `${floor}0${n}`;
    return { number, floor, room_type_code: roomTypeFor(number) };
  }),
);

type Row = {
  who: 'A' | 'B' | { name: string; email: string };
  status: ReservationStatus;
  from: number; // arrival offset from today
  to: number; // departure offset from today
  room: string;
  guests: number;
};

// Spec §6.13 rows 1–12. Every row has its own room, so no stays overlap.
const ROWS: Row[] = [
  { who: 'A', status: 'confirmed', from: 0, to: 2, room: '101', guests: 2 },
  { who: 'B', status: 'checked_in', from: -1, to: 1, room: '102', guests: 1 },
  { who: { name: 'Priya Nair', email: 'priya.nair@example.com' }, status: 'confirmed', from: 0, to: 1, room: '301', guests: 1 },
  { who: { name: 'Lim Wei Jie', email: 'weijie.lim@example.com' }, status: 'confirmed', from: 0, to: 3, room: '402', guests: 3 },
  { who: { name: 'Tom Becker', email: 'tom.becker@example.com' }, status: 'checked_in', from: -2, to: 2, room: '103', guests: 2 },
  { who: { name: 'Siti Aminah', email: 'siti.aminah@example.com' }, status: 'checked_in', from: -1, to: 0, room: '302', guests: 2 },
  { who: { name: 'Kenji Watanabe', email: 'kenji.watanabe@example.com' }, status: 'checked_out', from: -3, to: -1, room: '104', guests: 1 },
  { who: { name: 'Maria Santos', email: 'maria.santos@example.com' }, status: 'checked_out', from: -2, to: 0, room: '303', guests: 2 },
  { who: { name: 'Ahmad Faiz', email: 'ahmad.faiz@example.com' }, status: 'cancelled', from: 0, to: 2, room: '105', guests: 1 },
  { who: { name: 'Chloe Martin', email: 'chloe.martin@example.com' }, status: 'confirmed', from: 1, to: 3, room: '403', guests: 4 },
  { who: { name: 'Daniel Okafor', email: 'daniel.okafor@example.com' }, status: 'confirmed', from: 5, to: 7, room: '201', guests: 2 },
  { who: { name: 'Nurul Huda', email: 'nurul.huda@example.com' }, status: 'confirmed', from: -2, to: -1, room: '304', guests: 1 },
];

/** `hourKl`:00 Kuala Lumpur time on a date, as a UTC ISO string (KL is UTC+8, no DST). */
const klAt = (date: string, hourKl: number) => `${addDays(date, hourKl < 8 ? -1 : 0)}T${String((hourKl + 16) % 24).padStart(2, '0')}:00:00.000Z`;

export function buildSeed(o: { today: string; secret: string; demoGuests: DemoGuests }): Seed {
  const rateOf = (code: string) => ROOM_TYPES.find((t) => t.code === code)!.demo_rate_myr;

  const reservations = ROWS.map((row, i): SeedReservation => {
    const n = i + 1;
    const guest = row.who === 'A' ? o.demoGuests.a : row.who === 'B' ? o.demoGuests.b : row.who;
    const label = row.who === 'A' ? 'Demo Guest A' : row.who === 'B' ? 'Demo Guest B' : row.who.name;
    const arrival = addDays(o.today, row.from);
    const departure = addDays(o.today, row.to);
    const typeCode = roomTypeFor(row.room);
    const stayed = row.status === 'checked_in' || row.status === 'checked_out';
    return {
      label,
      booking_id: seedBookingId(o.secret, n),
      qr_token: seedToken(o.secret, n, 'qr'),
      room_token: row.status === 'checked_in' ? seedToken(o.secret, n, 'room') : null,
      guest_name: guest.name,
      guest_email: guest.email,
      guests: row.guests,
      room_type_code: typeCode,
      room_number: row.room,
      arrival,
      departure,
      status: row.status,
      room_total_myr: rateOf(typeCode) * nightsBetween(arrival, departure),
      checked_in_at: stayed ? klAt(arrival, 15) : null,
      checked_out_at: row.status === 'checked_out' ? klAt(departure, 11) : null,
      cancelled_at: row.status === 'cancelled' ? klAt(addDays(o.today, -1), 10) : null,
    };
  });

  const guestB = reservations[1];
  const orders: SeedOrder[] = [
    {
      order_number: 'MOMO-ORD-0001',
      booking_id: guestB.booking_id,
      payment: 'room_charge',
      fulfilment: 'room',
      status: 'completed',
      total_myr: 28,
      items: [{ name_snapshot: 'Demo room charge', unit_price_myr: 28, quantity: 1 }],
    },
  ];

  // Sample Playground events (spec M2 §6.9): visibly labelled, times relative to today in KL.
  const at = (offset: number, hhmm: string) => klLocalToIso(`${addDays(o.today, offset)}T${hhmm}`);
  const sample = 'Sample event for the demo. The real schedule will replace it.';
  const venue = 'The Playground (placeholder venue)';
  const event = (e: Partial<SeedEvent> & Pick<SeedEvent, 'title' | 'starts_at' | 'ends_at'>): SeedEvent => ({
    description: sample,
    venue,
    fee_myr: null,
    requirements: null,
    registration_url: null,
    availability: 'open',
    ...e,
  });
  const events: SeedEvent[] = [
    event({ title: 'Sample: Rooftop sunset session', starts_at: at(0, '18:30'), ends_at: at(0, '20:00') }),
    event({
      title: 'Sample: Batik painting workshop',
      starts_at: at(1, '15:00'),
      ends_at: at(1, '17:00'),
      fee_myr: 45,
      requirements: 'Ages 12+',
      registration_url: 'https://example.com/register',
      availability: 'limited',
    }),
    event({ title: 'Sample: Morning stretch', starts_at: at(2, '08:00'), ends_at: at(2, '09:00'), availability: 'full' }),
    event({ title: 'Sample: Live acoustic night', starts_at: at(-1, '20:00'), ends_at: at(-1, '22:00') }),
  ];

  // Seed requests on fictional in-house booking #5 so the staff queue isn't empty; demo guests start with none.
  const tom = reservations[4].booking_id;
  const service_requests: SeedRequest[] = [
    { booking_id: tom, category: 'towels', quantity: 2, notes: null, status: 'completed' },
    { booking_id: tom, category: 'maintenance', quantity: null, notes: 'Air-con is noisy', status: 'in_progress' },
  ];

  return {
    room_types: ROOM_TYPES.map((t) => ({ ...t, amenities: [...t.amenities] })),
    rooms: ROOMS.map((r) => ({ ...r })),
    reservations,
    orders,
    events,
    service_requests,
    menu_items: MENU_SEED.map((i) => ({ ...i, dietary: [...i.dietary] })),
    big_buns_settings: { ...BIG_BUNS_SETTINGS_SEED },
  };
}
