import { NextResponse, type NextRequest } from 'next/server';
import { STAFF_COOKIE, isStaffToken } from '@/lib/auth/staff-token';
import { STAFF_SURFACE_HEADER } from '@/lib/i18n/locales';

// Guards the staff surface. Pages redirect to the login; APIs answer 401.
// Route handlers and pages re-check the session as well (defence in depth).
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Staff pages stay English whatever language a guest chose in this browser (lib/i18n/request.ts).
  const headers = new Headers(request.headers);
  headers.set(STAFF_SURFACE_HEADER, '1');
  const pass = () => NextResponse.next({ request: { headers } });
  if (pathname === '/staff/login' || pathname === '/api/staff/login') return pass();
  if (await isStaffToken(request.cookies.get(STAFF_COOKIE)?.value)) return pass();
  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return NextResponse.redirect(new URL('/staff/login', request.url));
}

export const config = {
  matcher: ['/staff/:path*', '/api/staff/:path*'],
};
