import { NextResponse } from 'next/server';
import { z } from 'zod';
import { validate } from '@/lib/schema/validator';
import { pageContext } from '@/lib/server/context';

const Body = z.object({ text: z.string().max(500_000), pageId: z.string().optional() });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Send { text, pageId? }.' }, { status: 400 });
  const ctx = parsed.data.pageId ? await pageContext(parsed.data.pageId) : undefined;
  if (parsed.data.pageId && !ctx) return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
  const r = validate(parsed.data.text, { ctx: ctx ?? undefined });
  return NextResponse.json({ ...r, context: ctx ? { url: ctx.url, pageType: ctx.pageType, audience: ctx.audience } : null });
}
