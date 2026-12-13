import { apiError } from '@/lib/api-errors';
import { isStaff } from '@/lib/auth/staff-session';
import { createMenuItem } from '@/lib/db/menu';
import { validateMenuItem } from '@/lib/rules/menu-form';

/** Staff add a menu item (M5 spec §5.4). */
export async function POST(request: Request) {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  const valid = validateMenuItem(await request.json().catch(() => null));
  if (!valid.ok) return apiError('invalid_input', 400, { reason: valid.reason });
  try {
    return Response.json({ id: await createMenuItem(valid.value) }, { status: 201 });
  } catch (e) {
    console.error('menu create failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
