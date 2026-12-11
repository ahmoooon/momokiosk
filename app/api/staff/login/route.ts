import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { checkStaffPassword, startStaffSession } from '@/lib/auth/staff-session';
import { serverEnv } from '@/lib/env';

const bodySchema = z.object({ password: z.string().min(1).max(200) });

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('invalid_input', 400);
  if (!checkStaffPassword(parsed.data.password, serverEnv().STAFF_PASSWORD)) return apiError('unauthorized', 401);
  await startStaffSession();
  return Response.json({ ok: true });
}
