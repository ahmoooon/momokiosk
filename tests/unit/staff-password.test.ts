import { expect, it } from 'vitest';
import { checkStaffPassword } from '../../lib/auth/password.ts';

it('accepts the exact password', () => expect(checkStaffPassword('abc', 'abc')).toBe(true));
it('rejects a different password of the same length', () => expect(checkStaffPassword('abd', 'abc')).toBe(false));
it('rejects a shorter password without throwing', () => expect(checkStaffPassword('ab', 'abc')).toBe(false));
