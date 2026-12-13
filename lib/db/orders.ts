import type { BasketLine } from '../rules/big-buns.ts';
import { addDays, klLocalToIso } from '../time.ts';
import { getServiceClient } from './client.ts';
import { canTransition, ORDER_TRANSITIONS, orderNextStatuses, type OrderStatus } from './status.ts';

/** Big Buns orders (M5 spec §5.2, §5.4). Server-only, service role. */
export type PlaceOrderInput = {
  lines: BasketLine[];
  payment: 'pay_now' | 'room_charge';
  fulfilment: 'room' | 'pickup';
  reservationId: string | null;
  deviceId: string;
  idempotencyKey: string;
  now: Date;
};
export type PlaceOrderError = 'closed' | 'unavailable' | 'counter_only' | 'not_checked_in' | 'invalid';
export type PlaceOrderResult =
  | { ok: true; orderNumber: string; pickupNumber: number | null; totalMyr: number }
  | { ok: false; error: PlaceOrderError; unavailableIds?: string[] };

/** One transaction in Postgres (place_order): prices, hours, availability, stay status, pickup number. */
export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const { data, error } = await getServiceClient().rpc('place_order', {
    p_items: input.lines.map((l) => ({ item_id: l.itemId, quantity: l.quantity })),
    p_payment: input.payment,
    p_fulfilment: input.fulfilment,
    // The generated type says string; null is how a walk-in order is sent.
    p_reservation_id: input.reservationId as string,
    p_device_id: input.deviceId,
    p_idempotency_key: input.idempotencyKey,
    p_now: input.now.toISOString(),
  });
  if (error) throw new Error(`place_order failed: ${error.code}`);
  const r = data as { ok: boolean; error?: PlaceOrderError; unavailable_ids?: string[]; order_number?: string; pickup_number?: number | null; total_myr?: number };
  if (!r.ok) return { ok: false, error: r.error ?? 'invalid', ...(r.unavailable_ids ? { unavailableIds: r.unavailable_ids } : {}) };
  return { ok: true, orderNumber: r.order_number!, pickupNumber: r.pickup_number ?? null, totalMyr: Number(r.total_myr) };
}

export type StaffOrder = {
  id: string;
  orderNumber: string;
  pickupNumber: number | null;
  roomNumber: string | null;
  fulfilment: 'room' | 'pickup';
  payment: 'pay_now' | 'room_charge';
  status: OrderStatus;
  totalMyr: number;
  createdAt: string;
  items: { name: string; quantity: number; unitPriceMyr: number }[];
};

const OPEN: OrderStatus[] = ['pending', 'in_progress', 'ready_for_pickup'];

/** Open orders (any day) plus today's completed and cancelled ones, newest first. `klDay` is 'YYYY-MM-DD'. */
export async function listOrders(klDay: string): Promise<StaffOrder[]> {
  const since = klLocalToIso(`${klDay}T00:00`);
  const until = klLocalToIso(`${addDays(klDay, 1)}T00:00`);
  const { data, error } = await getServiceClient()
    .from('orders')
    .select('id, order_number, pickup_number, fulfilment, payment, status, total_myr, created_at, reservations(rooms(number)), order_items(name_snapshot, quantity, unit_price_myr, created_at)')
    .or(`status.in.(${OPEN.join(',')}),and(created_at.gte.${since},created_at.lt.${until})`)
    .order('created_at', { ascending: false });
  if (error) throw new Error(`order list failed: ${error.code}`);
  return data.map((o) => ({
    id: o.id,
    orderNumber: o.order_number,
    pickupNumber: o.pickup_number,
    roomNumber: o.reservations?.rooms?.number ?? null,
    fulfilment: o.fulfilment as StaffOrder['fulfilment'],
    payment: o.payment as StaffOrder['payment'],
    status: o.status as OrderStatus,
    totalMyr: Number(o.total_myr),
    createdAt: o.created_at,
    items: o.order_items.map((i) => ({ name: i.name_snapshot, quantity: i.quantity, unitPriceMyr: Number(i.unit_price_myr) })),
  }));
}

/** Open orders for the staff Orders tab count. */
export async function countOpenOrders(): Promise<number> {
  const { count, error } = await getServiceClient().from('orders').select('id', { count: 'exact', head: true }).in('status', OPEN);
  if (error) throw new Error(`open order count failed: ${error.code}`);
  return count ?? 0;
}

/** Compare-and-set, like service requests: only moves the order if it is still `from`. */
export async function transitionOrder(id: string, from: OrderStatus, to: OrderStatus): Promise<'ok' | 'invalid' | 'not_found' | 'conflict'> {
  if (!canTransition(ORDER_TRANSITIONS, from, to)) return 'invalid';
  const db = getServiceClient();
  const found = await db.from('orders').select('fulfilment').eq('id', id).maybeSingle();
  if (found.error) throw new Error(`order lookup failed: ${found.error.code}`);
  if (!found.data) return 'not_found';
  if (!orderNextStatuses(from, found.data.fulfilment as 'room' | 'pickup').includes(to)) return 'invalid';
  const { data, error } = await db.from('orders').update({ status: to }).eq('id', id).eq('status', from).select('id');
  if (error) throw new Error(`order transition failed: ${error.code}`);
  return data.length > 0 ? 'ok' : 'conflict';
}
