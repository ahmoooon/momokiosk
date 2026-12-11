import { createHash, timingSafeEqual } from 'node:crypto';

/** Constant-time comparison: hashing first makes both sides the same length. */
export function checkStaffPassword(input: string, expected: string): boolean {
  const a = createHash('sha256').update(input, 'utf8').digest();
  const b = createHash('sha256').update(expected, 'utf8').digest();
  return timingSafeEqual(a, b) && expected.length > 0;
}
