// Password gate (Next 16 "proxy", formerly middleware). On by default.
import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE, gateMode, validSession } from './lib/auth/session';

export async function proxy(req: NextRequest) {
  const mode = gateMode();
  if (mode === 'off') return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname === '/login' || pathname.startsWith('/api/auth/')) return NextResponse.next();
  if (mode === 'on' && (await validSession(req.cookies.get(COOKIE)?.value))) return NextResponse.next();
  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const to = req.nextUrl.clone();
  to.pathname = '/login';
  to.search = pathname === '/' ? '' : `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(to);
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.svg).*)'] };
