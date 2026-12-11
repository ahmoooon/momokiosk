import { endStaffSession } from '@/lib/auth/staff-session';

export async function POST() {
  await endStaffSession();
  return Response.json({ ok: true });
}
