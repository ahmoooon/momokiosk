import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { getInstayStay } from '@/lib/auth/kiosk-session';
import { createRequest } from '@/lib/db/requests';
import { validateRequest } from '@/lib/rules/requests';

const bodySchema = z.object({
  category: z.string().max(40),
  quantity: z.number().int().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

/** A verified in-stay guest asks for a hotel service (M2 spec §6.2). Idempotent per `idempotency-key`. */
export async function POST(request: Request) {
  const key = z.uuid().safeParse(request.headers.get('idempotency-key'));
  if (!key.success) return apiError('invalid_input', 400);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('invalid_input', 400);

  try {
    const stay = await getInstayStay();
    if (!stay) return apiError('not_verified', 401);
    const valid = validateRequest(parsed.data);
    if (!valid.ok) return apiError('invalid_input', 400, { reason: valid.reason });

    const result = await createRequest(stay.id, valid.value, key.data);
    if (!result.ok) return apiError(result.error, 409);
    return Response.json({ request: result.request }, { status: result.created ? 201 : 200 });
  } catch (e) {
    console.error('request create failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
