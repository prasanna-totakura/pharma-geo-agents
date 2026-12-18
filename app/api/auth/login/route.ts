import { NextResponse } from 'next/server';
import { COOKIE, gateMode, passwordMatches, sessionToken } from '@/lib/auth/session';

export async function POST(req: Request) {
  if (gateMode() === 'closed') return NextResponse.json({ error: 'APP_PASSWORD is not set on the server. Access is closed until it is.' }, { status: 503 });
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  if (!password || !(await passwordMatches(password))) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return NextResponse.json({ error: 'Incorrect password.' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await sessionToken(), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 12 });
  return res;
}
