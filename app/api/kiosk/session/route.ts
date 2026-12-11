import { endKioskSession } from '@/lib/auth/kiosk-session';

/** Idle reset, Home, "Not me" and "Done" end the guest session here. */
export async function DELETE() {
  await endKioskSession();
  return Response.json({ ok: true });
}
