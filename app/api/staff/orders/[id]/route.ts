import { after } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { isStaff } from '@/lib/auth/staff-session';
import { transitionOrder } from '@/lib/db/orders';
import { notifyOrderStatus } from '@/lib/notify/triggers';

const status = z.enum(['pending', 'in_progress', 'ready_for_pickup', 'completed', 'cancelled']);
const bodySchema = z.object({ from: status, to: status });

/** Staff move a Big Buns order to its next status, or cancel it (M5 spec §5.4). Compare-and-set. */
export async function PATCH(request: Request, ctx: RouteContext<'/api/staff/orders/[id]'>) {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return apiError('not_found', 404);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('invalid_input', 400);

  try {
    const result = await transitionOrder(id.data, parsed.data.from, parsed.data.to);
    if (result === 'invalid') return apiError('invalid_input', 400);
    if (result === 'not_found') return apiError('not_found', 404);
    if (result === 'conflict') return apiError('conflict', 409);
    after(() => notifyOrderStatus(id.data, parsed.data.to));
    return Response.json({ ok: true });
  } catch (e) {
    console.error('order transition failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
