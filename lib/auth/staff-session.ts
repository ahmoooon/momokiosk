import { cookies } from 'next/headers';
import { sessionCookieOptions } from './cookies';
import { signToken } from './jwt';
import { STAFF_COOKIE, STAFF_TTL_SEC, isStaffToken } from './staff-token';

export { checkStaffPassword } from './password';
export { STAFF_COOKIE, STAFF_TTL_SEC, isStaffToken } from './staff-token';

export async function startStaffSession(): Promise<void> {
  const token = await signToken({ role: 'staff' }, STAFF_TTL_SEC);
  (await cookies()).set(STAFF_COOKIE, token, sessionCookieOptions(STAFF_TTL_SEC));
}

export async function isStaff(): Promise<boolean> {
  return isStaffToken((await cookies()).get(STAFF_COOKIE)?.value);
}

export async function endStaffSession(): Promise<void> {
  (await cookies()).delete(STAFF_COOKIE);
}
