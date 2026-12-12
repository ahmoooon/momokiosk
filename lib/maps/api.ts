import { z } from 'zod';
import { apiError } from '../api-errors.ts';
import { registerLookupAttempt } from '../db/rate-limits.ts';
import { isLocale, type Locale } from '../i18n/locales.ts';
import { MapsUnavailable } from './types.ts';

/** 60 Google-backed calls per kiosk device, then a one-minute pause (reuses the lookup counter). */
const LIMIT = { max: 60, lockSeconds: 60 } as const;
const deviceSchema = z.uuid();

/** Google wants region subtags for Chinese. */
export function googleLanguage(lang: string | null): string {
  const l: Locale = isLocale(lang) ? lang : 'en';
  return l === 'zh-Hans' ? 'zh-CN' : l === 'zh-Hant' ? 'zh-TW' : l;
}

export const PLACE_ID = z.string().regex(/^[A-Za-z0-9_-]{6,200}$/);

/**
 * Wraps a kiosk maps route: per-device rate limit, then the handler; Google
 * trouble becomes 503 maps_unavailable, anything else 500. Handlers validate
 * their input before calling Google.
 */
export async function mapsHandler(request: Request, handler: () => Promise<Response>): Promise<Response> {
  const device = deviceSchema.safeParse(request.headers.get('x-kiosk-device'));
  if (!device.success) return apiError('invalid_input', 400);
  try {
    const wait = await registerLookupAttempt([`maps:device:${device.data}`], LIMIT.max, LIMIT.lockSeconds);
    if (wait > 0) return apiError('rate_limited', 429, { retryAfterSec: wait });
    return await handler();
  } catch (e) {
    if (e instanceof MapsUnavailable) {
      console.error('maps unavailable:', e.message);
      return apiError('maps_unavailable', 503);
    }
    console.error('maps route failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
