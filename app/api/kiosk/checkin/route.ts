import { apiError } from '@/lib/api-errors';
import { getKioskSession } from '@/lib/auth/kiosk-session';
import { completeCheckIn } from '@/lib/db/reservations';
import { serverEnv } from '@/lib/env';
import { klToday } from '@/lib/time';

export type CheckInSuccess = { roomNumber: string; roomUrl: string; firstName: string };

/** Called only after the keycard simulation; sets checked_in (idempotent per kiosk session). */
export async function POST() {
  try {
    const session = await getKioskSession('checkin');
    if (!session) return apiError('session_expired', 401);
    const result = await completeCheckIn(session.reservationId, session.sessionId, klToday());
    if (!result.ok) return apiError(result.error, result.error === 'not_found' ? 404 : 409);
    const base = serverEnv().APP_BASE_URL.replace(/\/$/, '');
    const body: CheckInSuccess = {
      roomNumber: result.roomNumber,
      roomUrl: `${base}/room/${result.roomToken}`,
      firstName: result.firstName,
    };
    return Response.json(body);
  } catch (e) {
    console.error('check-in failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
