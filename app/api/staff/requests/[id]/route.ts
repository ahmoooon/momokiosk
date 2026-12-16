import { after } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { isStaff } from '@/lib/auth/staff-session';
import { transitionRequest } from '@/lib/db/requests';
import { notifyRequestStatus } from '@/lib/notify/triggers';

const status = z.enum(['pending', 'in_progress', 'completed', 'cancelled']);
const bodySchema = z.object({ from: status, to: status });

/** Staff move a request along pending → in progress → completed, or cancel it (M2 spec §6.5). */
export async function PATCH(request: Request, ctx: RouteContext<'/api/staff/requests/[id]'>) {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return apiError('not_found', 404);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('invalid_input', 400);

  try {
    const result = await transitionRequest(id.data, parsed.data.from, parsed.data.to);
    if (result === 'invalid') return apiError('invalid_input', 400);
    if (result === 'not_found') return apiError('not_found', 404);
    if (result === 'conflict') return apiError('conflict', 409);
    after(() => notifyRequestStatus(id.data, parsed.data.to));
    return Response.json({ ok: true });
  } catch (e) {
    console.error('request transition failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
