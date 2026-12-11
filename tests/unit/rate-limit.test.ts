import { describe, expect, it } from 'vitest';
import { afterFailure, lockRemainingSec, lookupKeys, type LimitState } from '../../lib/db/rate-limit-rules.ts';

const now = new Date('2026-12-07T00:00:00Z');
const at = (sec: number) => new Date(now.getTime() + sec * 1000);

describe('lookup lockout', () => {
  it('counts four failures without locking', () => {
    let s: LimitState = { failures: 0, lockedUntil: null };
    for (let i = 0; i < 4; i++) s = afterFailure(s, now);
    expect(s).toEqual({ failures: 4, lockedUntil: null });
  });
  it('locks for 5 minutes on the 5th failure', () => {
    let s: LimitState = { failures: 0, lockedUntil: null };
    for (let i = 0; i < 5; i++) s = afterFailure(s, now);
    expect(s).toEqual({ failures: 0, lockedUntil: at(300) });
    expect(lockRemainingSec(s, now)).toBe(300);
    expect(lockRemainingSec(s, at(301))).toBe(0);
  });
  it('starts counting again after an expired lock', () => {
    const s = afterFailure({ failures: 0, lockedUntil: at(-1) }, now);
    expect(s).toEqual({ failures: 1, lockedUntil: null });
  });
  it('builds device and booking keys', () => {
    expect(lookupKeys('d1', null)).toEqual(['lookup:device:d1']);
    expect(lookupKeys('d1', 'MOMO-ABCD-2345')).toEqual(['lookup:device:d1', 'lookup:booking:MOMO-ABCD-2345']);
  });
});
