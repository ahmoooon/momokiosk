import { getServiceClient } from './client.ts';
import { LOCKOUT } from './rate-limit-rules.ts';

/**
 * Counts a manual-lookup attempt BEFORE the lookup runs, atomically in Postgres
 * (register_lookup_attempt), so parallel requests cannot slip past the lockout.
 * Returns the seconds to wait (0 = go ahead). A successful lookup must call
 * clearLimits, which removes the counted attempt. Maps calls reuse it as a
 * plain per-device cap (max calls, then a pause).
 */
export async function registerLookupAttempt(
  keys: string[],
  max: number = LOCKOUT.maxFailures,
  lockSeconds: number = LOCKOUT.lockMs / 1000,
): Promise<number> {
  if (keys.length === 0) return 0;
  const { data, error } = await getServiceClient().rpc('register_lookup_attempt', {
    p_keys: keys,
    p_max: max,
    p_lock_seconds: lockSeconds,
  });
  if (error) throw new Error(`register_lookup_attempt failed: ${error.code}`);
  return data;
}

export async function clearLimits(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const { error } = await getServiceClient().from('rate_limits').delete().in('key', keys);
  if (error) throw new Error(`rate_limits clear failed: ${error.code}`);
}
