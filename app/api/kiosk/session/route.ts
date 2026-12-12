import { endKioskSession, getInstayStay } from '@/lib/auth/kiosk-session';
import { firstName } from '@/lib/db/stay-rules';

export type KioskSessionState = { verified: false } | { verified: true; roomNumber: string; firstName: string };

/** Whether this kiosk currently holds a verified in-stay guest, so flows can skip the scan step. */
export async function GET() {
  try {
    const stay = await getInstayStay();
    const body: KioskSessionState = stay
      ? { verified: true, roomNumber: stay.roomNumber, firstName: firstName(stay.guestName) }
      : { verified: false };
    return Response.json(body);
  } catch (e) {
    console.error('session state failed:', (e as Error).message);
    return Response.json({ verified: false } satisfies KioskSessionState);
  }
}

/** Idle reset, Home, "Not me", "End session" and "Done" end the guest session here. */
export async function DELETE() {
  await endKioskSession();
  return Response.json({ ok: true });
}
