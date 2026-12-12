import { getServiceClient } from './client.ts';
import { LOCKOUT } from './rate-limit-rules.ts';

/**
 * Counts a manual-lookup attempt BEFORE the lookup runs, atomically in Postgres
 * (register_lookup_attempt), so parallel requests cannot slip past the lockout.
 * Returns the seconds to wait (0 = go ahead). A successful lookup must call
 * clearLimits, which removes the counted attempt.
 */
export async function registerLookupAttempt(keys: string[]): Promise<number> {
  if (keys.length === 0) return 0;
  const { data, error } = await getServiceClient().rpc('register_lookup_attempt', {
    p_keys: keys,
    p_max: LOCKOUT.maxFailures,
    p_lock_seconds: LOCKOUT.lockMs / 1000,
  });
  if (error) throw new Error(`register_lookup_attempt failed: ${error.code}`);
  return data;
}

export async function clearLimits(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const { error } = await getServiceClient().from('rate_limits').delete().in('key', keys);
  if (error) throw new Error(`rate_limits clear failed: ${error.code}`);
}

/**
 * Counts one hit for `key` in a fixed window (register_rate_hit, migration 0007):
 * up to `max` hits per `windowSeconds`. Returns the seconds to wait (0 = counted, go ahead).
 */
export async function registerRateHit(key: string, max: number, windowSeconds: number): Promise<number> {
  const { data, error } = await getServiceClient().rpc('register_rate_hit', {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) throw new Error(`register_rate_hit failed: ${error.code}`);
  return data;
}
