import { verifyToken } from './jwt';

export const STAFF_COOKIE = 'momo_staff';
export const STAFF_TTL_SEC = 28_800; // 8 h

export type StaffClaims = { role: 'staff' };

export async function isStaffToken(token: string | undefined): Promise<boolean> {
  const claims = await verifyToken<StaffClaims>(token);
  return claims?.role === 'staff';
}
