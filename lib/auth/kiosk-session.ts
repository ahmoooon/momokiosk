import { cookies } from 'next/headers';
import { findById, type ReservationRecord } from '@/lib/db/reservations';
import { createGuestSession, getActiveGuestSession, KIOSK_SESSION_TTL_SEC, revokeGuestSession, type GuestSessionPurpose } from '@/lib/db/sessions';
import { sessionCookieOptions } from './cookies';
import { signToken, verifyToken } from './jwt';

// The cookie only carries the session row id; the row (revocable, 15-minute
// absolute expiry) is re-checked on every kiosk API call.
export const KIOSK_COOKIE = 'momo_kiosk';

async function currentSessionId(): Promise<string | null> {
  const claims = await verifyToken<{ sid?: unknown }>((await cookies()).get(KIOSK_COOKIE)?.value);
  return typeof claims?.sid === 'string' ? claims.sid : null;
}

export async function startKioskSession(reservationId: string, purpose: GuestSessionPurpose, deviceId: string): Promise<void> {
  const previous = await currentSessionId();
  if (previous) await revokeGuestSession(previous).catch(() => undefined);
  const { id } = await createGuestSession(reservationId, purpose, deviceId);
  const token = await signToken({ sid: id }, KIOSK_SESSION_TTL_SEC);
  (await cookies()).set(KIOSK_COOKIE, token, sessionCookieOptions(KIOSK_SESSION_TTL_SEC));
}

export async function getKioskSession(
  purpose?: GuestSessionPurpose,
): Promise<{ sessionId: string; reservationId: string; purpose: GuestSessionPurpose } | null> {
  const sid = await currentSessionId();
  if (!sid) return null;
  const row = await getActiveGuestSession(sid);
  if (!row) return null;
  if (purpose && row.purpose !== purpose) return null;
  return { sessionId: row.id, reservationId: row.reservationId, purpose: row.purpose };
}

/**
 * The verified guest for in-stay actions (requests, reminders, room information):
 * an active kiosk session of any purpose whose stay is checked in right now.
 * The reservation is re-read on every call, so a stay checked out elsewhere
 * stops working immediately (M2 spec §6.1).
 */
export async function getInstayStay(): Promise<ReservationRecord | null> {
  const session = await getKioskSession();
  if (!session) return null;
  const stay = await findById(session.reservationId);
  return stay && stay.status === 'checked_in' ? stay : null;
}

export async function endKioskSession(): Promise<void> {
  try {
    const sid = await currentSessionId();
    if (sid) await revokeGuestSession(sid);
  } catch {
    // Best effort: the cookie is cleared regardless.
  }
  try {
    (await cookies()).delete(KIOSK_COOKIE);
  } catch {
    // Never throws.
  }
}
