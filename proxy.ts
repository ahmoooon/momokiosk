import { NextResponse, type NextRequest } from 'next/server';
import { STAFF_COOKIE, isStaffToken } from '@/lib/auth/staff-token';

// Guards the staff surface. Pages redirect to the login; APIs answer 401.
// Route handlers and pages re-check the session as well (defence in depth).
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/staff/login' || pathname === '/api/staff/login') return NextResponse.next();
  if (await isStaffToken(request.cookies.get(STAFF_COOKIE)?.value)) return NextResponse.next();
  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return NextResponse.redirect(new URL('/staff/login', request.url));
}

export const config = {
  matcher: ['/staff/:path*', '/api/staff/:path*'],
};
