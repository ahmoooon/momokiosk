import { apiError } from '@/lib/api-errors';
import { isStaff } from '@/lib/auth/staff-session';
import { countReminders, deleteEvent, getEvent, updateEvent } from '@/lib/db/events';
import { eventFormSchema, failedFields } from '@/lib/rules/event-form';

type Ctx = RouteContext<'/api/staff/events/[id]'>;

function failed(what: string, e: unknown) {
  console.error(`event ${what} failed:`, (e as Error).message);
  return apiError('server_error', 500);
}

/** How many guests saved a reminder, for the remove confirmation. */
export async function GET(_request: Request, ctx: Ctx) {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  const { id } = await ctx.params;
  try {
    if (!(await getEvent(id))) return apiError('not_found', 404);
    return Response.json({ reminders: await countReminders(id) });
  } catch (e) {
    return failed('read', e);
  }
}

/** Staff edit an event (M2 spec §6.6); the server re-validates the whole form. */
export async function PATCH(request: Request, ctx: Ctx) {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  const { id } = await ctx.params;
  const parsed = eventFormSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('invalid_input', 400, { fields: failedFields(parsed.error) });
  try {
    if (!(await updateEvent(id, parsed.data))) return apiError('not_found', 404);
    return Response.json({ ok: true });
  } catch (e) {
    return failed('update', e);
  }
}

/** Staff remove an event; guests' reminders for it go too. */
export async function DELETE(_request: Request, ctx: Ctx) {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  const { id } = await ctx.params;
  try {
    const result = await deleteEvent(id);
    if (!result.deleted) return apiError('not_found', 404);
    return Response.json({ remindersRemoved: result.remindersRemoved });
  } catch (e) {
    return failed('delete', e);
  }
}
