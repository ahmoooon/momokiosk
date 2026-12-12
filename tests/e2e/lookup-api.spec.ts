import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { generateBookingId } from '../../lib/ids/booking-id.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';

test.afterEach(releaseTestReservations);

type Body = Record<string, unknown>;

function lookup(request: APIRequestContext, device: string | null, data: Body) {
  return request.post('/api/kiosk/lookup', {
    headers: device ? { 'x-kiosk-device': device } : {},
    data,
  });
}

const manual = (email: string, bookingId: string, purpose = 'checkin') => ({ purpose, method: 'manual', email, bookingId });
const qr = (token: string, purpose = 'checkin') => ({ purpose, method: 'qr', token });

test('requires a kiosk device header', async ({ request }) => {
  const res = await lookup(request, null, qr('0'.repeat(32)));
  expect(res.status()).toBe(400);
  expect(await res.json()).toEqual({ error: 'invalid_input' });
});

test('QR lookup returns only what the screen needs and sets an httpOnly session', async ({ request }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 2 });
  const res = await lookup(request, randomUUID(), qr(r.qrToken));
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.stay.bookingId).toBe(r.bookingId);
  const text = JSON.stringify(body);
  expect(text).not.toContain(r.email);
  expect(text).not.toContain('@');
  expect(text).not.toContain('roomNumber');
  const cookie = res.headersArray().find((h) => h.name.toLowerCase() === 'set-cookie' && h.value.startsWith('momo_kiosk='));
  expect(cookie?.value).toContain('HttpOnly');
});

test('manual lookup ignores email case and booking ID formatting', async ({ request }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  const res = await lookup(request, randomUUID(), manual(r.email.toUpperCase(), r.bookingId.toLowerCase().replaceAll('-', '')));
  expect(res.status()).toBe(200);
});

test('five failed lookups lock the device; the sixth is refused even if correct', async ({ request }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  const device = randomUUID();
  for (let i = 0; i < 5; i++) {
    const res = await lookup(request, device, manual(r.email, generateBookingId()));
    expect(res.status(), `attempt ${i + 1}`).toBe(404);
  }
  const sixth = await lookup(request, device, manual(r.email, r.bookingId));
  expect(sixth.status()).toBe(429);
  const body = await sixth.json();
  expect(body.error).toBe('locked');
  expect(body.retryAfterSec).toBeGreaterThanOrEqual(1);
  expect(body.retryAfterSec).toBeLessThanOrEqual(300);
});

test('five failures on one booking ID from different devices lock that booking ID', async ({ request }) => {
  const target = generateBookingId();
  for (let i = 0; i < 5; i++) {
    const res = await lookup(request, randomUUID(), manual('nobody@e2e.momo.test', target));
    expect(res.status()).toBe(404);
  }
  const res = await lookup(request, randomUUID(), manual('nobody@e2e.momo.test', target));
  expect(res.status()).toBe(429);
});

test('parallel wrong lookups on one booking ID cannot slip past the lockout', async ({ request }) => {
  const target = generateBookingId();
  const results = await Promise.all(
    Array.from({ length: 10 }, () => lookup(request, randomUUID(), manual('nobody@e2e.momo.test', target))),
  );
  const statuses = results.map((res) => res.status());
  expect(statuses.filter((st) => st === 404)).toHaveLength(5);
  expect(statuses.filter((st) => st === 429)).toHaveLength(5);
});

test("one guest's email with another guest's booking ID finds nothing", async ({ request }) => {
  const a = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  const b = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  const res = await lookup(request, randomUUID(), manual(a.email, b.bookingId));
  expect(res.status()).toBe(404);
  const text = await res.text();
  expect(text).not.toContain(b.bookingId);
  expect(text).not.toContain(b.email);
  expect(JSON.parse(text)).toEqual({ error: 'not_found' });
});

test('unknown QR codes are never rate limited', async ({ request }) => {
  const device = randomUUID();
  for (let i = 0; i < 7; i++) {
    const res = await lookup(request, device, qr(randomUUID().replaceAll('-', '')));
    expect(res.status()).toBe(404);
  }
});

test('ineligible bookings get a specific reason and no session', async ({ request }) => {
  const cases = [
    [{ status: 'cancelled', arrivalOffset: 0, departureOffset: 2 }, 'checkin', 'cancelled'],
    [{ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 }, 'checkin', 'already_checked_in'],
    [{ status: 'confirmed', arrivalOffset: 1, departureOffset: 3 }, 'checkin', 'arrival_future'],
    [{ status: 'confirmed', arrivalOffset: -2, departureOffset: -1 }, 'checkin', 'departure_passed'],
    [{ status: 'checked_out', arrivalOffset: -2, departureOffset: 0 }, 'checkin', 'checked_out'],
    [{ status: 'confirmed', arrivalOffset: 0, departureOffset: 2 }, 'checkout', 'not_checked_in'],
    [{ status: 'checked_out', arrivalOffset: -2, departureOffset: 0 }, 'checkout', 'already_checked_out'],
  ] as const;
  for (const [setup, purpose, code] of cases) {
    const r = await createTestReservation({ ...setup });
    const res = await lookup(request, randomUUID(), qr(r.qrToken, purpose));
    expect(res.status(), code).toBe(409);
    expect(await res.json()).toMatchObject({ error: code });
    expect(res.headersArray().some((h) => h.name.toLowerCase() === 'set-cookie' && h.value.startsWith('momo_kiosk='))).toBe(false);
  }
});

test('ending the kiosk session clears the cookie', async ({ request }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 1 });
  await lookup(request, randomUUID(), qr(r.qrToken));
  const res = await request.delete('/api/kiosk/session');
  expect(res.status()).toBe(200);
  const cleared = res.headersArray().find((h) => h.name.toLowerCase() === 'set-cookie' && h.value.startsWith('momo_kiosk='));
  expect(cleared?.value).toMatch(/momo_kiosk=;|Max-Age=0|Expires=Thu, 01 Jan 1970/i);
});

// M2: in-stay verification (spec §6.1).
test('instay lookup verifies a checked-in stay and the session reports it', async ({ request }) => {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: -1, departureOffset: 1 });
  const before = await request.get('/api/kiosk/session');
  expect(await before.json()).toEqual({ verified: false });

  const res = await lookup(request, randomUUID(), manual(r.email, r.bookingId, 'instay'));
  expect(res.status()).toBe(200);
  const session = await (await request.get('/api/kiosk/session')).json();
  expect(session).toMatchObject({ verified: true, firstName: 'E2E' });
  expect(session.roomNumber).toMatch(/^\d{3}$/);

  await request.delete('/api/kiosk/session');
  expect(await (await request.get('/api/kiosk/session')).json()).toEqual({ verified: false });
});

test('instay lookup refuses stays that are not checked in', async ({ request }) => {
  const cases = [
    { status: 'confirmed' as const, from: 0, to: 2, error: 'not_checked_in' },
    { status: 'checked_out' as const, from: -2, to: 0, error: 'checked_out' },
    { status: 'cancelled' as const, from: 0, to: 2, error: 'cancelled' },
  ];
  for (const c of cases) {
    const r = await createTestReservation({ status: c.status, arrivalOffset: c.from, departureOffset: c.to });
    const res = await lookup(request, randomUUID(), qr(r.qrToken, 'instay'));
    expect(res.status(), c.status).toBe(409);
    expect(await res.json(), c.status).toEqual({ error: c.error });
  }
  expect(await (await request.get('/api/kiosk/session')).json()).toEqual({ verified: false });
});
