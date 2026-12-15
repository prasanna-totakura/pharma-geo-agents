import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db';
import { pageContext } from '@/lib/server/context';
import { generate, recommend } from '@/lib/schema/generator';
import { validate } from '@/lib/schema/validator';
import { suggestValues } from '@/lib/llm';
import { config } from '@/lib/config';

export const maxDuration = 60;
const Body = z.object({ pageId: z.string(), types: z.array(z.string()).max(30).optional(), edits: z.record(z.string(), z.string().max(2000)).optional(), ai: z.boolean().optional() });

export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: 'Send { pageId, types?, edits?, ai? }.' }, { status: 400 });
  const ctx = await pageContext(b.data.pageId);
  if (!ctx) return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
  const db = await getDb();
  const [p] = await db.select().from(schema.pages).where(eq(schema.pages.id, b.data.pageId));
  let aiNote = config.llmEnabled() ? '' : 'AI assist off (no API key): values come from page rules and the approved profile only.';
  if (b.data.ai && config.llmEnabled()) {
    const rec = recommend(ctx);
    const s = await suggestValues(ctx.url, p.segments.map((x) => ({ ...x, tag: '' })), b.data.types ?? [...rec.primary, ...rec.supporting], ctx.evidence);
    aiNote = s.note;
    if (Object.keys(s.evidence).length) {
      ctx.evidence = { ...ctx.evidence, ...s.evidence };
      await db.update(schema.pages).set({ evidence: ctx.evidence }).where(eq(schema.pages.id, p.id));
    }
  }
  const g = generate(ctx, { types: b.data.types, edits: b.data.edits, existingJsonld: p.existingJsonld });
  const v = validate(g.json, { ctx });
  const live = p.existingJsonld ? validate(p.existingJsonld, { ctx }) : null;
  return NextResponse.json({
    generated: g, validation: v, aiNote, llmEnabled: config.llmEnabled(),
    page: { id: p.id, url: p.finalUrl, title: p.title, pageType: p.pageType, audience: p.audience, typeConfirmed: p.typeConfirmed, classifyReason: (p.geo as { classifyReason?: string }).classifyReason ?? '', existingJsonld: p.existingJsonld, auditId: p.auditId },
    live: live ? { score: live.score, blocked: live.blocked, findings: live.findings.length } : null,
  });
}
