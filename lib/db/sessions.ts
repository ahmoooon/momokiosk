import { getServiceClient } from './client.ts';

/** Kiosk guest sessions: 15-minute absolute expiry, revocable (spec §6.5). */
export const KIOSK_SESSION_TTL_SEC = 900;

export type GuestSessionPurpose = 'checkin' | 'checkout' | 'instay';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function createGuestSession(
  reservationId: string,
  purpose: GuestSessionPurpose,
  deviceId: string,
): Promise<{ id: string }> {
  const expiresAt = new Date(Date.now() + KIOSK_SESSION_TTL_SEC * 1000).toISOString();
  const { data, error } = await getServiceClient()
    .from('guest_sessions')
    .insert({ reservation_id: reservationId, kind: 'kiosk', purpose, device_id: deviceId, expires_at: expiresAt })
    .select('id')
    .single();
  if (error) throw new Error(`createGuestSession failed: ${error.code}`);
  return { id: data.id };
}

export async function getActiveGuestSession(
  id: string,
): Promise<{ id: string; reservationId: string; purpose: GuestSessionPurpose } | null> {
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await getServiceClient()
    .from('guest_sessions')
    .select('id, reservation_id, purpose')
    .eq('id', id)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error(`getActiveGuestSession failed: ${error.code}`);
  if (!data) return null;
  return { id: data.id, reservationId: data.reservation_id, purpose: data.purpose as GuestSessionPurpose };
}

export async function revokeGuestSession(id: string): Promise<void> {
  if (!UUID_RE.test(id)) return;
  const { error } = await getServiceClient()
    .from('guest_sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id)
    .is('revoked_at', null);
  if (error) throw new Error(`revokeGuestSession failed: ${error.code}`);
}
