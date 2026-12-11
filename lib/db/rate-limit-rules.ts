/** Manual-lookup lockout (spec §6.5): 5 failures lock the key for 5 minutes. */
export const LOCKOUT = { maxFailures: 5, lockMs: 300_000 } as const;

export type LimitState = { failures: number; lockedUntil: Date | null };

export function lockRemainingSec(s: LimitState, now: Date): number {
  if (!s.lockedUntil) return 0;
  return Math.max(0, Math.ceil((s.lockedUntil.getTime() - now.getTime()) / 1000));
}

/** Reference rule, unit-tested; register_lookup_attempt (migration 0004) implements it atomically in SQL. */
export function afterFailure(s: LimitState, now: Date): LimitState {
  if (lockRemainingSec(s, now) > 0) return s; // already locked: callers refuse before counting
  const failures = (s.lockedUntil ? 0 : s.failures) + 1;
  if (failures >= LOCKOUT.maxFailures) {
    return { failures: 0, lockedUntil: new Date(now.getTime() + LOCKOUT.lockMs) };
  }
  return { failures, lockedUntil: null };
}

export function lookupKeys(deviceId: string, bookingId: string | null): string[] {
  const keys = [`lookup:device:${deviceId}`];
  if (bookingId) keys.push(`lookup:booking:${bookingId}`);
  return keys;
}
