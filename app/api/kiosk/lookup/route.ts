import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { startKioskSession } from '@/lib/auth/kiosk-session';
import { normaliseBookingId } from '@/lib/ids/booking-id';
import { normaliseToken } from '@/lib/ids/tokens';
import { clearLimits, registerLookupAttempt } from '@/lib/db/rate-limits';
import { lookupKeys } from '@/lib/db/rate-limit-rules';
import { findByEmailAndBookingId, findByQrToken, toStaySummary, type ReservationRecord } from '@/lib/db/reservations';
import { checkInEligibility, checkOutEligibility, instayEligibility } from '@/lib/db/status';
import { klToday } from '@/lib/time';

const purpose = z.enum(['checkin', 'checkout', 'instay']);
const bodySchema = z.discriminatedUnion('method', [
  z.object({ purpose, method: z.literal('qr'), token: z.string().max(200) }),
  z.object({ purpose, method: z.literal('manual'), email: z.string().trim().min(1).max(254), bookingId: z.string().max(40) }),
]);
const deviceSchema = z.uuid();

/**
 * Verify a guest by booking QR or email + booking ID. Typing a room number
 * never grants access. Manual attempts are rate-limited per device and per
 * booking ID (5 failures → 5 minutes); QR tokens are unguessable, so not limited.
 */
export async function POST(request: Request) {
  const device = deviceSchema.safeParse(request.headers.get('x-kiosk-device'));
  if (!device.success) return apiError('invalid_input', 400);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('invalid_input', 400);
  const body = parsed.data;

  try {
    let reservation: ReservationRecord | null = null;
    if (body.method === 'qr') {
      const token = normaliseToken(body.token);
      reservation = token ? await findByQrToken(token) : null;
      if (!reservation) return apiError('not_found', 404);
    } else {
      const bookingId = normaliseBookingId(body.bookingId);
      const keys = lookupKeys(device.data, bookingId);
      // Counted as a failure up front (atomically); a match clears it.
      const lockedFor = await registerLookupAttempt(keys);
      if (lockedFor > 0) return apiError('locked', 429, { retryAfterSec: lockedFor });
      reservation = bookingId ? await findByEmailAndBookingId(body.email, bookingId) : null;
      if (!reservation) return apiError('not_found', 404);
      await clearLimits(keys);
    }

    const eligibility =
      body.purpose === 'checkin'
        ? checkInEligibility(reservation, klToday())
        : body.purpose === 'checkout'
          ? checkOutEligibility(reservation)
          : instayEligibility(reservation);
    if (eligibility !== 'ok') {
      // The guest has proven who they are, so telling them their arrival date is fine.
      return apiError(eligibility, 409, eligibility === 'arrival_future' ? { arrival: reservation.arrival } : undefined);
    }

    await startKioskSession(reservation.id, body.purpose, device.data);
    return Response.json({ stay: toStaySummary(reservation) });
  } catch (e) {
    console.error('lookup failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
