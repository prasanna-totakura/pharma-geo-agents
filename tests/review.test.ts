import { afterAll, beforeAll, describe, expect, it } from 'vitest';
process.env.DATABASE_URL = 'memory://';
import { and, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { runBatch } from '@/lib/audit/run';
import { auditSummary } from '@/lib/audit/summary';
import { POST as decide } from '@/app/api/findings/[id]/decision/route';
import { POST as approve } from '@/app/api/pages/[id]/approve/route';
import { POST as undo } from '@/app/api/decisions/[id]/undo/route';
import { POST as complete } from '@/app/api/audits/[id]/complete/route';
import { startFixtureSite } from './helpers/fixtureServer';

const req = (body: unknown) => new Request('http://x/', { method: 'POST', body: JSON.stringify(body) });
const p = (id: string) => ({ params: Promise.resolve({ id }) });

describe('review workflow: decisions, MLR approval, undo, complete (SAMPLE DATA site)', () => {
  let site: Awaited<ReturnType<typeof startFixtureSite>>;
  let auditId = '';
  beforeAll(async () => {
    site = await startFixtureSite();
    const db = await getDb();
    const [a] = await db.insert(schema.audits).values({ name: 'SAMPLE review', startUrl: `${site.origin}/`, origin: site.origin, mode: 'domain', pageLimit: 10 }).returning();
    await db.insert(schema.auditUrls).values({ auditId: a.id, url: `${site.origin}/`, position: 0 });
    auditId = a.id;
    let r; for (let i = 0; i < 10; i++) { r = await runBatch(a.id, { maxUrls: 5, fetch: { allowPrivateForTests: true } }); if (r.finished) break; }
  });
  afterAll(async () => { await site.close(); });

  it('summary: blocked safety page, health, GEO checks; Google is not part of the status', async () => {
    const s = (await auditSummary(auditId))!;
    const safety = s.pages.find((x) => x.path === '/safety')!;
    expect(safety.status).toBe('Blocked – medical conflict');
    expect(safety.health?.pct).not.toBeNull();
    expect((safety.health?.blocked ?? 0) + (safety.health?.needsApproval ?? 0)).toBeGreaterThan(0);
    expect(s.metrics.blocked).toBeGreaterThanOrEqual(1);
    expect(s.geo).toHaveLength(10);
    expect(s.findings.some((f) => f.layer === 'google')).toBe(false);
    expect(safety.gated.some((g) => g.key === 'Drug.warning')).toBe(true);
  });

  it('pharma findings need an MLR decision; critical approval needs a reference; undo restores', async () => {
    const db = await getDb();
    const s = (await auditSummary(auditId))!;
    const safety = s.pages.find((x) => x.path === '/safety')!;
    const claim = s.findings.find((f) => f.pageId === safety.id && f.rule === 'claim')!;
    expect((await decide(req({ kind: 'accept' }), p(claim.id))).status).toBe(400);
    expect((await decide(req({ kind: 'mlr_approve' }), p(claim.id))).status).toBe(400);
    const rej = await decide(req({ kind: 'mlr_reject', note: 'Remove the claim' }), p(claim.id));
    expect(rej.status).toBe(200);
    const { decisionId } = await rej.json();
    expect((await db.select().from(schema.findings).where(eq(schema.findings.id, claim.id)))[0].state).toBe('mlr_rejected');
    // Still blocked: a rejection is a record, the finding resolves only on re-crawl.
    expect((await auditSummary(auditId))!.pages.find((x) => x.id === safety.id)!.status).toBe('Blocked – medical conflict');
    expect((await undo(req({}), p(decisionId))).status).toBe(200);
    expect((await db.select().from(schema.findings).where(eq(schema.findings.id, claim.id)))[0].state).toBe('open');
    const tech = s.findings.find((f) => f.layer !== 'pharma' && f.severity !== 'info')!;
    expect((await decide(req({ kind: 'mlr_approve', note: 'x' }), p(tech.id))).status).toBe(400);
    expect((await decide(req({ kind: 'confirm' }), p(tech.id))).status).toBe(200);
  });

  it('records MLR approval of a gated value found on the page, and refuses values with no evidence', async () => {
    const db = await getDb();
    const s = (await auditSummary(auditId))!;
    const safety = s.pages.find((x) => x.path === '/safety')!;
    expect((await approve(req({ key: 'Drug.doseSchedule', reference: 'MLR-1' }), p(safety.id))).status).toBe(422);
    expect((await approve(req({ key: 'Drug.name', reference: 'MLR-1' }), p(safety.id))).status).toBe(400); // not gated
    expect((await approve(req({ key: 'Drug.warning', reference: 'MLR-123' }), p(safety.id))).status).toBe(200);
    const [pg] = await db.select().from(schema.pages).where(eq(schema.pages.id, safety.id));
    expect((pg.evidence as Record<string, { source: string }>)['Drug.warning'].source).toBe('approved');
    const d = await db.select().from(schema.decisions).where(and(eq(schema.decisions.pageId, safety.id), eq(schema.decisions.kind, 'mlr_approve')));
    expect(d[0].payload).toMatchObject({ key: 'Drug.warning', reference: 'MLR-123' });
  });

  it('complete needs confirmation while findings are undecided, then locks decisions', async () => {
    const r1 = await complete(req({}), p(auditId));
    expect(r1.status).toBe(409);
    expect((await complete(req({ confirmOpen: true }), p(auditId))).status).toBe(200);
    const s = (await auditSummary(auditId))!;
    expect(s.audit.status).toBe('complete');
    const f = s.findings.find((x) => x.layer !== 'pharma' && x.severity !== 'info')!;
    expect((await decide(req({ kind: 'accept' }), p(f.id))).status).toBe(409);
  });
});
