import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { isStaff } from '@/lib/auth/staff-session';
import { deleteMenuItem, setAvailable, updateMenuItem } from '@/lib/db/menu';
import { validateMenuItem } from '@/lib/rules/menu-form';

const availableOnly = z.object({ available: z.boolean() }).strict();

/** Staff edit a menu item, or just mark it sold out / available (M5 spec §5.4). */
export async function PATCH(request: Request, ctx: RouteContext<'/api/staff/menu/[id]'>) {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return apiError('not_found', 404);
  const body = await request.json().catch(() => null);
  try {
    const toggle = availableOnly.safeParse(body);
    let found: boolean;
    if (toggle.success) {
      found = await setAvailable(id.data, toggle.data.available);
    } else {
      const valid = validateMenuItem(body);
      if (!valid.ok) return apiError('invalid_input', 400, { reason: valid.reason });
      found = await updateMenuItem(id.data, valid.value);
    }
    return found ? Response.json({ ok: true }) : apiError('not_found', 404);
  } catch (e) {
    console.error('menu update failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<'/api/staff/menu/[id]'>) {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return apiError('not_found', 404);
  try {
    return (await deleteMenuItem(id.data)) ? Response.json({ ok: true }) : apiError('not_found', 404);
  } catch (e) {
    console.error('menu delete failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
