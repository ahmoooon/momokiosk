import { cookies } from 'next/headers';
import { after } from 'next/server';
import { apiError } from '@/lib/api-errors';
import { getKioskSession } from '@/lib/auth/kiosk-session';
import { startEmailUpdates } from '@/lib/db/notify';
import { completeCheckIn } from '@/lib/db/reservations';
import { serverEnv } from '@/lib/env';
import { LOCALE_COOKIE, isLocale } from '@/lib/i18n/locales';
import { defaultNotifyDeps, notifyStay } from '@/lib/notify/send';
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
    // Trigger 1: the welcome email with the room page link, once per stay. Never blocks the check-in.
    const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
    const first = await startEmailUpdates(session.reservationId, isLocale(cookie) ? cookie : 'en').catch((e) => {
      console.error('email updates start failed:', (e as Error).message);
      return false;
    });
    if (first) {
      after(() =>
        notifyStay(session.reservationId, 'checked_in', (t) => ({ text: t('notify.checkedIn', { room: result.roomNumber }) }), defaultNotifyDeps(result.roomToken)),
      );
    }
    return Response.json(body);
  } catch (e) {
    console.error('check-in failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
