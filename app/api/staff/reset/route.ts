import { apiError } from '@/lib/api-errors';
import { isStaff } from '@/lib/auth/staff-session';
import { resetDemo } from '@/lib/db/reset';

export async function POST() {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  try {
    const reservations = await resetDemo();
    return Response.json({ reservations });
  } catch (e) {
    console.error('reset failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
