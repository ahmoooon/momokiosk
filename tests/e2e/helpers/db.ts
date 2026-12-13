import { randomUUID } from 'node:crypto';
import { getServiceClient } from '../../../lib/db/client.ts';
import type { ReservationStatus } from '../../../lib/db/status.ts';
import { generateBookingId } from '../../../lib/ids/booking-id.ts';
import { generateToken } from '../../../lib/ids/tokens.ts';
import { addDays, klToday } from '../../../lib/time.ts';

/** Test-only bookings use this domain; teardown deletes them. */
export const TEST_EMAIL_DOMAIN = '@e2e.momo.test';

export function testEmail(): string {
  return `t-${randomUUID()}${TEST_EMAIL_DOMAIN}`;
}

/** Ids created by this worker's current test; released after each test so 20 rooms suffice. */
const created: string[] = [];

/** afterEach: delete this test's stays (scoped to the ids it created and the test email domain). */
export async function releaseTestReservations(): Promise<void> {
  if (created.length === 0) return;
  const ids = created.splice(0);
  const { error } = await getServiceClient()
    .from('reservations')
    .delete()
    .in('id', ids)
    .like('guest_email', `%${TEST_EMAIL_DOMAIN}`);
  if (error) throw new Error(`test reservation release failed: ${error.code}`);
}

export async function createTestReservation(o: {
  status: ReservationStatus;
  arrivalOffset: number;
  departureOffset: number;
  roomCharge?: number;
  email?: string;
}): Promise<{ id: string; bookingId: string; qrToken: string; email: string }> {
  const db = getServiceClient();
  const today = klToday();
  const arrival = addDays(today, o.arrivalOffset);
  const departure = addDays(today, o.departureOffset);
  const email = o.email ?? testEmail();

  const { data: types, error: typesError } = await db.from('room_types').select('id').order('sort_order');
  if (typesError) throw new Error(`room_types read failed: ${typesError.code}`);
  if (types.length === 0) throw new Error('No room types: seed the database first (npm run seed).');

  for (const type of types) {
    const bookingId = generateBookingId();
    const qrToken = generateToken();
    const { data, error } = await db.rpc('create_booking', {
      p_room_type_id: type.id,
      p_arrival: arrival,
      p_departure: departure,
      p_guests: 1,
      p_guest_name: 'E2E Test Guest',
      p_guest_email: email,
      p_booking_id: bookingId,
      p_qr_token: qrToken,
      p_room_total: 100,
    });
    if (error) throw new Error(`create_booking failed: ${error.code}`);
    const result = data as { ok: boolean; reservation_id?: string };
    if (!result.ok || !result.reservation_id) continue;

    const id = result.reservation_id;
    created.push(id);
    const now = new Date().toISOString();
    if (o.status !== 'confirmed') {
      const patch =
        o.status === 'checked_in'
          ? { status: o.status, checked_in_at: now, room_token: generateToken() }
          : o.status === 'checked_out'
            ? { status: o.status, checked_in_at: now, checked_out_at: now }
            : { status: o.status, cancelled_at: now };
      const { error: updError } = await db.from('reservations').update(patch).eq('id', id);
      if (updError) throw new Error(`test reservation update failed: ${updError.code}`);
    }

    if (o.roomCharge) {
      const { data: order, error: orderError } = await db
        .from('orders')
        .insert({
          order_number: `E2E-${randomUUID().slice(0, 8)}`,
          reservation_id: id,
          payment: 'room_charge',
          fulfilment: 'room',
          status: 'completed',
          total_myr: o.roomCharge,
        })
        .select('id')
        .single();
      if (orderError) throw new Error(`test order insert failed: ${orderError.code}`);
      const { error: itemError } = await db.from('order_items').insert({
        order_id: order.id,
        name_snapshot: 'Demo room charge',
        unit_price_myr: o.roomCharge,
        quantity: 1,
      });
      if (itemError) throw new Error(`test order item insert failed: ${itemError.code}`);
    }
    return { id, bookingId, qrToken, email };
  }
  throw new Error(`No room available for a test stay ${arrival} → ${departure}.`);
}

export async function getReservationStatus(id: string): Promise<ReservationStatus> {
  const { data, error } = await getServiceClient().from('reservations').select('status').eq('id', id).single();
  if (error) throw new Error(`status read failed: ${error.code}`);
  return data.status as ReservationStatus;
}

export async function revokeAllSessionsFor(reservationId: string): Promise<void> {
  const { error } = await getServiceClient()
    .from('guest_sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('reservation_id', reservationId)
    .is('revoked_at', null);
  if (error) throw new Error(`session revoke failed: ${error.code}`);
}

// --- M5 Big Buns -------------------------------------------------------------

/** Test kiosk devices live in one UUID range so teardown can remove their walk-in orders. */
export const TEST_DEVICE_MIN = '00000000-0000-4000-8e2e-000000000000';
export const TEST_DEVICE_MAX = '00000000-0000-4000-8e2e-ffffffffffff';

export function testDevice(): string {
  return `00000000-0000-4000-8e2e-${randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

export async function setBigBunsHours(opensAt: string, closesAt: string): Promise<void> {
  const { error } = await getServiceClient().from('big_buns_settings').update({ opens_at: opensAt, closes_at: closesAt }).eq('id', 1);
  if (error) throw new Error(`hours update failed: ${error.code}`);
}

export type BigBunsSnapshot = { opens_at: string; closes_at: string; promo: string };

/** Tests save the live settings first and put them back exactly (staff may have changed them). */
export async function saveBigBunsSettings(): Promise<BigBunsSnapshot> {
  const { data, error } = await getServiceClient().from('big_buns_settings').select('opens_at, closes_at, promo').eq('id', 1).single();
  if (error) throw new Error(`settings read failed: ${error.code}`);
  return data;
}

export async function restoreBigBunsSettings(s: BigBunsSnapshot): Promise<void> {
  const { error } = await getServiceClient()
    .from('big_buns_settings')
    .update({ opens_at: s.opens_at, closes_at: s.closes_at, promo: s.promo })
    .eq('id', 1);
  if (error) throw new Error(`settings restore failed: ${error.code}`);
}

export async function setMenuItemAvailable(code: string, available: boolean): Promise<void> {
  const { error } = await getServiceClient().from('menu_items').update({ available }).eq('code', code);
  if (error) throw new Error(`availability update failed: ${error.code}`);
}

export async function menuItemId(code: string): Promise<string> {
  const { data, error } = await getServiceClient().from('menu_items').select('id').eq('code', code).single();
  if (error) throw new Error(`menu item ${code} not found: ${error.code}`);
  return data.id;
}

export async function ordersFor(filter: { reservationId?: string; deviceId?: string }) {
  let q = getServiceClient()
    .from('orders')
    .select('id, order_number, pickup_number, payment, fulfilment, status, total_myr, paid_at, order_items(name_snapshot, unit_price_myr, quantity)')
    .order('created_at');
  if (filter.reservationId) q = q.eq('reservation_id', filter.reservationId);
  if (filter.deviceId) q = q.eq('device_id', filter.deviceId);
  const { data, error } = await q;
  if (error) throw new Error(`orders read failed: ${error.code}`);
  return data;
}

/** Walk-in orders from test devices (orders of test stays go with the stays). */
export async function deleteTestOrders(): Promise<void> {
  const db = getServiceClient();
  const o = await db.from('orders').delete().gte('device_id', TEST_DEVICE_MIN).lte('device_id', TEST_DEVICE_MAX);
  if (o.error) throw new Error(`test orders delete failed: ${o.error.code}`);
  const rl = await db.from('rate_limits').delete().like('key', 'order:00000000-0000-4000-8e2e-%');
  if (rl.error) throw new Error(`test order limits delete failed: ${rl.error.code}`);
}

export type MenuItemSnapshot = { code: string; name: string; description: string; price_myr: number; available: boolean };

/** Specs that edit a real menu item save it first and put it back exactly. */
export async function saveMenuItem(code: string): Promise<MenuItemSnapshot> {
  const { data, error } = await getServiceClient().from('menu_items').select('code, name, description, price_myr, available').eq('code', code).single();
  if (error || !data.code) throw new Error(`menu item ${code} read failed`);
  return { ...data, code: data.code };
}

export async function restoreMenuItem(s: MenuItemSnapshot): Promise<void> {
  const { code, ...row } = s;
  const { error } = await getServiceClient().from('menu_items').update(row).eq('code', code);
  if (error) throw new Error(`menu item ${code} restore failed: ${error.code}`);
}

/**
 * Test mall directory (M6): the fixture Pavilion (`e2e-mall-pavilion` in
 * tests/fixtures/maps) with four listed stores. Teardown removes every
 * `e2e-` directory; the real Pavilion and TRX snapshots are never touched.
 */
export const TEST_MALL_ID = 'e2e-mall-pavilion';
export async function seedTestMallDirectory(): Promise<void> {
  const { saveDirectory } = await import('../../../lib/db/malls.ts');
  await saveDirectory({ placeId: TEST_MALL_ID, name: 'Pavilion Kuala Lumpur', url: 'https://www.pavilion-kl.com/shop/', parser: 'pavilion', minStores: 1 }, [
    { name: 'Prada', lot: 'Lot 2.22.00 & 3.24.00, Level 2 & 3, Couture Pavilion', category: null, detailUrl: null },
    { name: 'Prada Beauty', lot: 'Lot 3.01.01, Level 3, Fashion Avenue', category: null, detailUrl: null },
    { name: 'Miu Miu', lot: 'Lot 2.10.00, Level 2, Couture Pavilion', category: null, detailUrl: null },
    { name: 'E2E Quota Boutique', lot: 'Lot 1.01.00', category: null, detailUrl: null },
  ]);
}

export async function removeTestMallDirectories(): Promise<void> {
  const { error } = await getServiceClient().from('mall_directories').delete().like('place_id', 'e2e-%');
  if (error) throw new Error(`test mall directory cleanup failed: ${error.code}`);
}
