import { NextResponse } from 'next/server';
import { z } from 'zod';
import { validate } from '@/lib/schema/validator';
import { pageContext } from '@/lib/server/context';
import { healthOf } from '@/lib/schema/health';
import { siteScopeOf } from '@/lib/server/store';

const Body = z.object({ text: z.string().max(500_000), pageId: z.string().optional() });

/** Validate JSON-LD. With a page: content checks, plus schema health if this schema were published. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Send { text, pageId? }.' }, { status: 400 });
  const ctx = parsed.data.pageId ? await pageContext(parsed.data.pageId) : undefined;
  if (parsed.data.pageId && !ctx) return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
  const r = validate(parsed.data.text, { ctx: ctx ?? undefined });
  const health = ctx ? healthOf(ctx, parsed.data.text, { siteScope: await siteScopeOf(parsed.data.pageId!) }) : null;
  return NextResponse.json({ ...r, health, context: ctx ? { url: ctx.url, pageType: ctx.pageType, audience: ctx.audience } : null });
}
