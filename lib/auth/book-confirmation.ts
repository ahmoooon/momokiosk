import { cookies } from 'next/headers';
import { sessionCookieOptions } from './cookies';
import { signToken, verifyToken } from './jwt';

// Short-lived signed pointer to the booking just made, so /book/confirmation
// survives a refresh while its URL carries nothing guessable.
export const BOOK_CONF_COOKIE = 'momo_book_conf';
const TTL_SEC = 3600;

export async function setBookingConfirmation(reservationId: string): Promise<void> {
  const token = await signToken({ reservationId }, TTL_SEC);
  (await cookies()).set(BOOK_CONF_COOKIE, token, sessionCookieOptions(TTL_SEC));
}

export async function readBookingConfirmation(): Promise<string | null> {
  const claims = await verifyToken<{ reservationId?: unknown }>((await cookies()).get(BOOK_CONF_COOKIE)?.value);
  return typeof claims?.reservationId === 'string' ? claims.reservationId : null;
}
