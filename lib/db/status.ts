/** Allowed status values and transitions, validated server-side (spec §6.3). */
export type ReservationStatus = 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled';
export type WorkStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';
export type OrderStatus = WorkStatus | 'ready_for_pickup';

export const RESERVATION_TRANSITIONS: Record<ReservationStatus, readonly ReservationStatus[]> = {
  confirmed: ['checked_in', 'cancelled'],
  checked_in: ['checked_out'],
  checked_out: [],
  cancelled: [],
};

export const REQUEST_TRANSITIONS: Record<WorkStatus, readonly WorkStatus[]> = {
  pending: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['in_progress', 'cancelled'],
  in_progress: ['ready_for_pickup', 'completed', 'cancelled'],
  ready_for_pickup: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

/** Next statuses for an order: room orders skip "ready for pickup"; pickup orders must pass through it. */
export function orderNextStatuses(status: OrderStatus, fulfilment: 'room' | 'pickup'): OrderStatus[] {
  return ORDER_TRANSITIONS[status].filter((to) =>
    fulfilment === 'room' ? to !== 'ready_for_pickup' : !(status === 'in_progress' && to === 'completed'),
  );
}

export function canTransition<S extends string>(map: Record<S, readonly S[]>, from: S, to: S): boolean {
  return map[from]?.includes(to) ?? false;
}

export type CheckInEligibility =
  | 'ok'
  | 'cancelled'
  | 'already_checked_in'
  | 'checked_out'
  | 'arrival_future'
  | 'departure_passed';

/** Spec §6.6, checked in this order. Dates are KL `YYYY-MM-DD` (string compare is date order). */
export function checkInEligibility(
  r: { status: ReservationStatus; arrival: string; departure: string },
  today: string,
): CheckInEligibility {
  if (r.status === 'cancelled') return 'cancelled';
  if (r.status === 'checked_in') return 'already_checked_in';
  if (r.status === 'checked_out') return 'checked_out';
  if (r.arrival > today) return 'arrival_future';
  if (r.departure <= today) return 'departure_passed';
  return 'ok';
}

export type CheckOutEligibility = 'ok' | 'already_checked_out' | 'not_checked_in' | 'cancelled';

export function checkOutEligibility(r: { status: ReservationStatus }): CheckOutEligibility {
  switch (r.status) {
    case 'checked_in':
      return 'ok';
    case 'checked_out':
      return 'already_checked_out';
    case 'confirmed':
      return 'not_checked_in';
    case 'cancelled':
      return 'cancelled';
  }
}

export type InstayEligibility = 'ok' | 'not_checked_in' | 'checked_out' | 'cancelled';

/** In-stay actions (requests, reminders, room information) need a checked-in stay (M2 spec §6.1). */
export function instayEligibility(r: { status: ReservationStatus }): InstayEligibility {
  switch (r.status) {
    case 'checked_in':
      return 'ok';
    case 'confirmed':
      return 'not_checked_in';
    case 'checked_out':
      return 'checked_out';
    case 'cancelled':
      return 'cancelled';
  }
}
