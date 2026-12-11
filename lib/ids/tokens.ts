import { createHmac, randomBytes } from 'node:crypto';

/** 128-bit opaque tokens as lowercase hex (survives keyboard-wedge scanners). */
export const TOKEN_REGEX = /^[0-9a-f]{32}$/;

export function generateToken(): string {
  return randomBytes(16).toString('hex');
}

export function seedToken(secret: string, n: number, field: 'qr' | 'room'): string {
  return createHmac('sha256', secret).update(`seed:${n}:${field}`).digest('hex').slice(0, 32);
}

export function normaliseToken(input: string): string | null {
  const token = input.trim().toLowerCase();
  return TOKEN_REGEX.test(token) ? token : null;
}
