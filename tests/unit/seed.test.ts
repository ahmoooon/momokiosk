import { describe, expect, it } from 'vitest';
import { buildSeed, type DemoGuests } from '../../lib/db/seed.ts';
import { BOOKING_ID_REGEX } from '../../lib/ids/booking-id.ts';
import { TOKEN_REGEX } from '../../lib/ids/tokens.ts';

const today = '2026-12-07';
const secret = 'x'.repeat(32);
const demoGuests: DemoGuests = {
  a: { name: 'Real A', email: 'a@real.test' },
  b: { name: 'Real B', email: 'b@real.test' },
};
const seed = buildSeed({ today, secret, demoGuests });
const byLabel = (label: string) => seed.reservations.find((r) => r.label === label)!;

describe('buildSeed', () => {
  it('builds 3 room types over 20 rooms (10/6/4)', () => {
    expect(seed.room_types).toHaveLength(3);
    const count = (code: string) => seed.rooms.filter((r) => r.room_type_code === code).length;
    expect([count('queen'), count('twin'), count('family')]).toEqual([10, 6, 4]);
    const expected = [1, 2, 3, 4].flatMap((f) => [1, 2, 3, 4, 5].map((n) => `${f}0${n}`));
    expect(seed.rooms.map((r) => r.number)).toEqual(expected);
  });

  it('builds 12 reservations with unique well-formed IDs and tokens', () => {
    expect(seed.reservations).toHaveLength(12);
    expect(new Set(seed.reservations.map((r) => r.status))).toEqual(
      new Set(['confirmed', 'checked_in', 'checked_out', 'cancelled']),
    );
    for (const r of seed.reservations) {
      expect(r.booking_id).toMatch(BOOKING_ID_REGEX);
      expect(r.qr_token).toMatch(TOKEN_REGEX);
    }
    expect(new Set(seed.reservations.map((r) => r.booking_id)).size).toBe(12);
    expect(new Set(seed.reservations.map((r) => r.qr_token)).size).toBe(12);
  });

  it('makes Demo Guest A a confirmed arrival today', () => {
    const a = byLabel('Demo Guest A');
    expect(a).toMatchObject({ status: 'confirmed', arrival: '2026-12-07', departure: '2026-12-09', guest_email: 'a@real.test' });
  });

  it('makes Demo Guest B checked in with one MYR 28 room charge', () => {
    const b = byLabel('Demo Guest B');
    expect(b).toMatchObject({ status: 'checked_in', arrival: '2026-12-06', departure: '2026-12-08' });
    const orders = seed.orders.filter((o) => o.booking_id === b.booking_id);
    expect(orders).toHaveLength(1);
    expect(orders[0].total_myr).toBe(28);
  });

  it('includes the departed, no-show and arriving-tomorrow edge cases', () => {
    const rows = seed.reservations;
    expect(rows.some((r) => r.status === 'checked_out' && r.departure === '2026-12-06')).toBe(true);
    expect(rows.some((r) => r.status === 'confirmed' && r.arrival === '2026-12-05' && r.departure === '2026-12-06')).toBe(true);
    expect(rows.some((r) => r.status === 'confirmed' && r.arrival === '2026-12-08')).toBe(true);
  });

  it('never double-books a room', () => {
    const live = seed.reservations.filter((r) => r.status !== 'cancelled');
    for (const x of live) {
      for (const y of live) {
        if (x === y || x.room_number !== y.room_number) continue;
        expect(x.arrival < y.departure && y.arrival < x.departure, `${x.label} vs ${y.label}`).toBe(false);
      }
    }
  });

  it('gives room tokens to checked-in rows only', () => {
    for (const r of seed.reservations) {
      if (r.status === 'checked_in') expect(r.room_token).toMatch(TOKEN_REGEX);
      else expect(r.room_token).toBeNull();
    }
  });

  it('uses example.com for every fictional guest', () => {
    for (const r of seed.reservations) {
      if (r.label.startsWith('Demo Guest')) continue;
      expect(r.guest_email.endsWith('@example.com'), r.label).toBe(true);
    }
  });

  it('is deterministic per secret', () => {
    expect(buildSeed({ today, secret, demoGuests })).toEqual(seed);
    const other = buildSeed({ today, secret: 'y'.repeat(32), demoGuests });
    expect(other.reservations[0].booking_id).not.toBe(seed.reservations[0].booking_id);
  });

  it('adds 4 sample events, one already ended, all titled "Sample:"', () => {
    expect(seed.events).toHaveLength(4);
    expect(seed.events.every((e) => e.title.startsWith('Sample: '))).toBe(true);
    expect(seed.events.map((e) => [e.title, e.starts_at, e.ends_at, e.fee_myr, e.availability])).toEqual([
      ['Sample: Rooftop sunset session', '2026-12-07T10:30:00.000Z', '2026-12-07T12:00:00.000Z', null, 'open'],
      ['Sample: Batik painting workshop', '2026-12-08T07:00:00.000Z', '2026-12-08T09:00:00.000Z', 45, 'limited'],
      ['Sample: Morning stretch', '2026-12-09T00:00:00.000Z', '2026-12-09T01:00:00.000Z', null, 'full'],
      ['Sample: Live acoustic night', '2026-12-06T12:00:00.000Z', '2026-12-06T14:00:00.000Z', null, 'open'],
    ]);
    const batik = seed.events[1];
    expect(batik.requirements).toBe('Ages 12+');
    expect(batik.registration_url).toBe('https://example.com/register');
  });

  it('seeds two requests on booking #5 and none for the demo guests', () => {
    const tom = seed.reservations[4].booking_id;
    expect(seed.service_requests).toEqual([
      { booking_id: tom, category: 'towels', quantity: 2, notes: null, status: 'completed' },
      { booking_id: tom, category: 'maintenance', quantity: null, notes: 'Air-con is noisy', status: 'in_progress' },
    ]);
  });
});
