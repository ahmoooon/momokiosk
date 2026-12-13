import { apiError } from '@/lib/api-errors';
import { isStaff } from '@/lib/auth/staff-session';
import { updateBigBunsSettings } from '@/lib/db/menu';
import { validateSettings } from '@/lib/rules/menu-form';

/** Staff set Big Buns' opening hours and promotion (M5 spec §5.4). */
export async function PUT(request: Request) {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  const valid = validateSettings(await request.json().catch(() => null));
  if (!valid.ok) return apiError('invalid_input', 400, { reason: valid.reason });
  try {
    await updateBigBunsSettings(valid.value);
    return Response.json({ ok: true });
  } catch (e) {
    console.error('big buns settings update failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
