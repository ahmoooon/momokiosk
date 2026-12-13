import { API_ERROR_CODES, type ApiErrorCode } from '../api-errors.ts';
import { getDeviceId } from './device-id.ts';

export type KioskResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: ApiErrorCode;
      retryAfterSec?: number;
      arrival?: string;
      /** Big Buns: items that sold out, and when ordering opens. */
      unavailableIds?: string[];
      opensAt?: string;
    };

const isCode = (x: unknown): x is ApiErrorCode => (API_ERROR_CODES as readonly unknown[]).includes(x);

/** JSON fetch for kiosk APIs. Never throws: failures map to error codes. */
export async function kioskFetch<T>(path: string, init?: RequestInit): Promise<KioskResult<T>> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { 'content-type': 'application/json', 'x-kiosk-device': getDeviceId(), ...init?.headers },
      cache: 'no-store',
    });
  } catch {
    return { ok: false, error: 'network' };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (res.ok) return { ok: true, data: body as T };
  const b = (body ?? {}) as { error?: unknown; retryAfterSec?: unknown; arrival?: unknown; unavailableIds?: unknown; opensAt?: unknown };
  return {
    ok: false,
    error: isCode(b.error) ? b.error : res.status === 401 ? 'session_expired' : 'server_error',
    retryAfterSec: typeof b.retryAfterSec === 'number' ? b.retryAfterSec : undefined,
    arrival: typeof b.arrival === 'string' ? b.arrival : undefined,
    unavailableIds: Array.isArray(b.unavailableIds) ? b.unavailableIds.filter((x): x is string => typeof x === 'string') : undefined,
    opensAt: typeof b.opensAt === 'string' ? b.opensAt : undefined,
  };
}
