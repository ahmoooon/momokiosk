import { kioskFetch, type KioskResult } from './api.ts';
import { createRequestCache } from './request-cache.ts';

/**
 * Maps answers (search results, place details, routes) kept in the kiosk's
 * memory for 10 minutes, so switching chips, modes or airports back and forth
 * doesn't ask Google again. Memory only: nothing is stored, and a reload clears it.
 */
const cache = createRequestCache<KioskResult<unknown>>({ ttlMs: 10 * 60_000, max: 80, keep: (r) => r.ok });

export function mapsGet<T>(path: string): Promise<KioskResult<T>> {
  return cache.get(path, () => kioskFetch<unknown>(path)) as Promise<KioskResult<T>>;
}

/** A cached answer for `path`, if there is one, to show at once without a loading state. */
export function mapsPeek<T>(path: string): KioskResult<T> | undefined {
  return cache.peek(path) as KioskResult<T> | undefined;
}
