import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { endKioskSession, getKioskSession } from '@/lib/auth/kiosk-session';
import { removeChannels } from '@/lib/db/notify';
import { completeCheckout, getCheckoutSummary, type CheckoutSummary } from '@/lib/db/reservations';

export type { CheckoutSummary };

/** The verified guest's stay and unpaid room charges. */
export async function GET() {
  try {
    const session = await getKioskSession('checkout');
    if (!session) return apiError('session_expired', 401);
    const summary = await getCheckoutSummary(session.reservationId);
    if (!summary) return apiError('not_found', 404);
    return Response.json(summary);
  } catch (e) {
    console.error('checkout summary failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}

const bodySchema = z.object({ paid: z.boolean() });

/** Settles the stay. `paid` is true only after the demo payment succeeded. */
export async function POST(request: Request) {
  try {
    const session = await getKioskSession('checkout');
    if (!session) return apiError('session_expired', 401);
    const body = bodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError('invalid_input', 400);
    const outcome = await completeCheckout(session.reservationId, session.sessionId, body.data.paid);
    if (outcome === 'not_found') return apiError('not_found', 404);
    if (outcome !== 'ok') return apiError(outcome, 409);
    await endKioskSession();
    // The guest has left: stop their updates. A failure here must not undo the check-out.
    await removeChannels(session.reservationId).catch((e) => console.error('channel clean-up failed:', (e as Error).message));
    return Response.json({ ok: true });
  } catch (e) {
    console.error('checkout failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
