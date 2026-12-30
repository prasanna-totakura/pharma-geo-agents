import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db';
import { pageContext } from '@/lib/server/context';
import { generate, recommend } from '@/lib/schema/generator';
import { validate } from '@/lib/schema/validator';
import { suggestValues } from '@/lib/llm';
import { config } from '@/lib/config';
import { typeStates } from '@/lib/schema/coverage';
import { healthOf } from '@/lib/schema/health';
import { siteScopeOf } from '@/lib/server/store';
import { drugId, orgId, siteId } from '@/lib/schema/ids';
import { checkDraft } from '@/lib/server/checked';
/** First sentence of a finding, cut at a word boundary, for the type-state summary. */
const shortMsg = (m: string) => { const s = m.split(/(?<=\.)\s/)[0].replace(/\.$/, ''); return s.length <= 160 ? s : `${s.slice(0, 160).replace(/\s+\S*$/, '')}…`; };

export const maxDuration = 60;
const Body = z.object({ pageId: z.string(), types: z.array(z.string()).max(30).optional(), edits: z.record(z.string(), z.string().max(2000)).optional(), ai: z.boolean().optional(), connect: z.boolean().optional() });

/** "Connect to site entities" off: drop the site-wide links (isPartOf, publisher, manufacturer) and the site nodes. */
function disconnect(json: string, origin: string, productUrl?: string): string {
  const o = JSON.parse(json) as { '@graph': Record<string, unknown>[] };
  const site = new Set([orgId(origin), siteId(origin)]);
  void productUrl; void drugId;
  o['@graph'] = o['@graph'].filter((n) => !site.has(String(n['@id']))).map((n) => {
    const c = { ...n };
    for (const k of ['isPartOf', 'publisher', 'manufacturer']) { const v = c[k] as { '@id'?: string } | undefined; if (v && typeof v === 'object' && site.has(String(v['@id']))) delete c[k]; }
    return c;
  });
  return JSON.stringify(o, null, 2);
}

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
  if (b.data.connect === false) g.json = disconnect(g.json, ctx.origin, ctx.productUrl);
  // Maker → checker (Part E): the checker re-checks the draft independently and removes only what is Blocked and removable.
  const c = await checkDraft(p.id, ctx, g.json, p.existingJsonld);
  g.json = c.json;
  const v = validate(g.json, { ctx });
  const live = p.existingJsonld ? validate(p.existingJsonld, { ctx }) : null;
  const issuesByType: Record<string, string[]> = {};
  for (const f of live?.findings ?? []) if (f.layer !== 'google' && f.severity !== 'note')
    for (const t of live!.types) if (new RegExp(`\\b${t}\\b`).test(f.message)) (issuesByType[t] ??= []).push(shortMsg(f.message));
  const states = typeStates(ctx, p.existingJsonld, issuesByType);
  const siteScope = await siteScopeOf(p.id);
  const health = healthOf(ctx, g.json, { siteScope }), liveHealth = healthOf(ctx, p.existingJsonld, { siteScope });
  return NextResponse.json({
    generated: g, validation: v, checked: { exportable: c.check.exportable, steps: c.check.steps, issues: c.check.issues, trail: c.check.trail, removed: c.removed }, aiNote, llmEnabled: config.llmEnabled(), typeStates: states,
    health: health.pct != null ? health : null, liveHealth: liveHealth.pct != null ? liveHealth : null,
    page: { id: p.id, url: p.finalUrl, title: p.title, pageType: p.pageType, audience: p.audience, typeConfirmed: p.typeConfirmed, classifyReason: (p.geo as { classifyReason?: string }).classifyReason ?? '', existingJsonld: p.existingJsonld, auditId: p.auditId, ldBlocks: (p.geo as { ldBlocks?: number }).ldBlocks ?? (p.existingJsonld ? 1 : 0) },
    live: live ? { blocked: live.blocked, findings: live.findings.length } : null,
  });
}
