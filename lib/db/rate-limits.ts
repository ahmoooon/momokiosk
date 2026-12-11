import { getServiceClient } from './client.ts';
import { afterFailure, lockRemainingSec, type LimitState } from './rate-limit-rules.ts';

async function loadStates(keys: string[]): Promise<Map<string, LimitState>> {
  const states = new Map<string, LimitState>();
  if (keys.length === 0) return states;
  const { data, error } = await getServiceClient()
    .from('rate_limits')
    .select('key, failures, locked_until')
    .in('key', keys);
  if (error) throw new Error(`rate_limits read failed: ${error.code}`);
  for (const row of data) {
    states.set(row.key, {
      failures: row.failures,
      lockedUntil: row.locked_until ? new Date(row.locked_until) : null,
    });
  }
  return states;
}

/** Maximum lock seconds remaining across the keys (0 = free to try). */
export async function checkLimits(keys: string[], now: Date = new Date()): Promise<number> {
  const states = await loadStates(keys);
  let max = 0;
  for (const s of states.values()) max = Math.max(max, lockRemainingSec(s, now));
  return max;
}

export async function recordFailure(keys: string[], now: Date = new Date()): Promise<void> {
  if (keys.length === 0) return;
  const states = await loadStates(keys);
  const rows = keys.map((key) => {
    const next = afterFailure(states.get(key) ?? { failures: 0, lockedUntil: null }, now);
    return { key, failures: next.failures, locked_until: next.lockedUntil?.toISOString() ?? null };
  });
  const { error } = await getServiceClient().from('rate_limits').upsert(rows, { onConflict: 'key' });
  if (error) throw new Error(`rate_limits write failed: ${error.code}`);
}

export async function clearLimits(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const { error } = await getServiceClient().from('rate_limits').delete().in('key', keys);
  if (error) throw new Error(`rate_limits clear failed: ${error.code}`);
}
