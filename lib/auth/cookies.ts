/** Shared cookie flags: httpOnly, SameSite=Lax, Secure on Vercel (HTTPS). */
export function sessionCookieOptions(maxAgeSec: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.VERCEL === '1',
    path: '/',
    maxAge: maxAgeSec,
  };
}
