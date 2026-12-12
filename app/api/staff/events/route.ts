import { apiError } from '@/lib/api-errors';
import { isStaff } from '@/lib/auth/staff-session';
import { createEvent } from '@/lib/db/events';
import { eventFormSchema, failedFields } from '@/lib/rules/event-form';

/** Staff add a Playground event (M2 spec §6.6). */
export async function POST(request: Request) {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  const parsed = eventFormSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('invalid_input', 400, { fields: failedFields(parsed.error) });
  try {
    return Response.json({ id: await createEvent(parsed.data) }, { status: 201 });
  } catch (e) {
    console.error('event create failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
