import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { getInstayStay } from '@/lib/auth/kiosk-session';
import { saveReminder } from '@/lib/db/reminders';

const bodySchema = z.object({ eventId: z.string().max(64) });

/** A verified in-stay guest saves an event reminder to their room page (M2 spec §6.3). */
export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('invalid_input', 400);

  try {
    const stay = await getInstayStay();
    if (!stay) return apiError('not_verified', 401);
    const result = await saveReminder(stay.id, parsed.data.eventId, new Date());
    if (result === 'not_found') return apiError('not_found', 404);
    if (result === 'event_ended') return apiError('event_ended', 409);
    return Response.json({ status: result });
  } catch (e) {
    console.error('reminder save failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
