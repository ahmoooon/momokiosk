import { createHmac, randomBytes } from 'node:crypto';

/** No 0/O, 1/I/L: unambiguous when read aloud or typed. 31 characters. */
export const BOOKING_ID_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const BOOKING_ID_REGEX = /^MOMO-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/;

const ALPHABET_SIZE = BOOKING_ID_ALPHABET.length; // 31
const ACCEPT_BELOW = 256 - (256 % ALPHABET_SIZE); // 248: rejection sampling, no modulo bias

function bytesToChars(next: () => Uint8Array, count: number): string {
  let out = '';
  while (out.length < count) {
    for (const b of next()) {
      if (b < ACCEPT_BELOW) out += BOOKING_ID_ALPHABET[b % ALPHABET_SIZE];
      if (out.length === count) break;
    }
  }
  return out;
}

function format(chars: string): string {
  return `MOMO-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export function generateBookingId(): string {
  return format(bytesToChars(() => randomBytes(16), 8));
}

/** Stable per (secret, n): the printed QR sheet survives Reset demo. */
export function seedBookingId(secret: string, n: number): string {
  let counter = 0;
  return format(
    bytesToChars(() => createHmac('sha256', secret).update(`seed:${n}:booking:${counter++}`).digest(), 8),
  );
}

/** Accepts any case, spaces or dashes; returns canonical form or null. */
export function normaliseBookingId(input: string): string | null {
  const compact = input.toUpperCase().replace(/[\s-]/g, '');
  if (!compact.startsWith('MOMO') || compact.length !== 12) return null;
  const id = format(compact.slice(4));
  return BOOKING_ID_REGEX.test(id) ? id : null;
}
