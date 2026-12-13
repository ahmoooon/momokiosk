import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { getInstayStay, getKioskSession } from '@/lib/auth/kiosk-session';
import { getBigBunsSettings } from '@/lib/db/menu';
import { placeOrder } from '@/lib/db/orders';
import { registerRateHit } from '@/lib/db/rate-limits';
import { findById } from '@/lib/db/reservations';
import { validateBasket } from '@/lib/rules/big-buns';

/** Per kiosk device (M5 spec §5.2): 10 orders in 10 minutes. */
export const ORDER_LIMIT = { max: 10, windowSeconds: 600 };

const bodySchema = z.object({
  lines: z.array(z.object({ itemId: z.uuid(), quantity: z.number() })).max(20),
  payment: z.enum(['pay_now', 'room_charge']),
  fulfilment: z.enum(['room', 'pickup']),
});

/**
 * Places a Big Buns order. Anyone may pay now and pick up; room delivery or a
 * room charge needs a verified kiosk session, and place_order checks the stay
 * is still checked in. Prices, hours and availability are checked in Postgres.
 */
export async function POST(request: Request) {
  const device = z.uuid().safeParse(request.headers.get('x-kiosk-device'));
  const key = z.uuid().safeParse(request.headers.get('idempotency-key'));
  if (!device.success || !key.success) return apiError('invalid_input', 400);

  try {
    const wait = await registerRateHit(`order:${device.data}`, ORDER_LIMIT.max, ORDER_LIMIT.windowSeconds);
    if (wait > 0) return apiError('rate_limited', 429, { retryAfterSec: wait });

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return apiError('invalid_input', 400);
    const basket = validateBasket(parsed.data.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity })));
    if (!basket.ok) return apiError('invalid_input', 400, { reason: basket.reason });
    const { payment, fulfilment } = parsed.data;

    // A room needs the verified stay; a checked-out stay is refused by place_order as not_checked_in.
    const needsRoom = payment === 'room_charge' || fulfilment === 'room';
    let reservationId: string | null;
    if (needsRoom) {
      const session = await getKioskSession();
      if (!session) return apiError('not_verified', 401);
      reservationId = session.reservationId;
    } else {
      reservationId = (await getInstayStay())?.id ?? null;
    }

    const result = await placeOrder({
      lines: basket.lines,
      payment,
      fulfilment,
      reservationId,
      deviceId: device.data,
      idempotencyKey: key.data,
      now: new Date(),
    });
    if (!result.ok) {
      if (result.error === 'invalid') return apiError('invalid_input', 400);
      if (result.error === 'closed') return apiError('closed', 409, { opensAt: (await getBigBunsSettings()).opensAt });
      if (result.error === 'unavailable') return apiError('unavailable', 409, { unavailableIds: result.unavailableIds ?? [] });
      return apiError(result.error, 409);
    }
    const roomNumber = reservationId ? ((await findById(reservationId))?.roomNumber ?? null) : null;
    return Response.json(
      { orderNumber: result.orderNumber, pickupNumber: result.pickupNumber, totalMyr: result.totalMyr, roomNumber },
      { status: 201 },
    );
  } catch (e) {
    console.error('order failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
