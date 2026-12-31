import { afterAll, beforeAll, describe, expect, it } from 'vitest';
process.env.DATABASE_URL = 'memory://';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { createAudit } from '@/lib/server/store';
import { runBatch, pauseAudit } from '@/lib/audit/run';
import { startFixtureSite } from './helpers/fixtureServer';

describe('batched audit: pause / resume keeps completed work (SAMPLE DATA site)', () => {
  let site: Awaited<ReturnType<typeof startFixtureSite>>;
  const fetch = { allowPrivateForTests: true };
  beforeAll(async () => { site = await startFixtureSite(); });
  afterAll(async () => { await site.close(); });

  it('runs in batches, pauses, resumes from the next URL, and finishes with findings and health', async () => {
    // createAudit validates URLs with the production guard, so build the audit row for the loopback fixture directly.
    const db = await getDb();
    const [a] = await db.insert(schema.audits).values({ name: 'SAMPLE', startUrl: `${site.origin}/`, origin: site.origin, mode: 'domain', pageLimit: 10 }).returning();
    await db.insert(schema.auditUrls).values({ auditId: a.id, url: `${site.origin}/`, position: 0 });

    const b1 = await runBatch(a.id, { maxUrls: 2, fetch });
    expect(b1).toMatchObject({ status: 'running', processed: 2 });
    const done1 = await db.select().from(schema.pages).where(eq(schema.pages.auditId, a.id));
    expect(done1.length).toBe(2);

    expect(await pauseAudit(a.id)).toBe(true);
    const paused = await runBatch(a.id, { maxUrls: 2, fetch }); // resume = run again; lease reacquired, status back to running
    expect(paused.processed).toBeGreaterThan(0);
    const after = await db.select().from(schema.pages).where(eq(schema.pages.auditId, a.id));
    expect(after.length).toBeGreaterThan(done1.length);
    for (const p of done1) expect(after.some((x) => x.id === p.id)).toBe(true); // completed work kept

    let r = paused;
    for (let i = 0; i < 10 && !r.finished; i++) r = await runBatch(a.id, { maxUrls: 3, fetch });
    expect(r.finished).toBe(true);
    const urls = await db.select().from(schema.auditUrls).where(eq(schema.auditUrls.auditId, a.id));
    const reason = (p: string) => urls.find((u) => u.url === `${site.origin}${p}`)?.reason;
    expect(reason('/private/secret')).toBe('Disallowed by robots.txt');
    expect(reason('/login')).toMatch(/Login-gated/);
    const [final] = await db.select().from(schema.audits).where(eq(schema.audits.id, a.id));
    expect(final.status).toBe('review');
    expect(final.profile).toMatchObject({ brand: 'CARDIVEX', molecule: 'cardivastatin calcium' });
    const pages = await db.select().from(schema.pages).where(eq(schema.pages.auditId, a.id));
    const safety = pages.find((p) => p.finalUrl.endsWith('/safety'))!;
    const sh = safety.health as { expected: number; pct: number | null; tiers: unknown[]; blocked: number; needsApproval: number };
    expect(sh.expected).toBeGreaterThan(0);
    expect(sh.pct).not.toBeNull();
    expect(sh.tiers).toHaveLength(3);
    expect(sh.blocked + sh.needsApproval).toBeGreaterThan(0);
    const f = await db.select().from(schema.findings).where(eq(schema.findings.pageId, safety.id));
    const crit = f.filter((x) => x.severity === 'blocked' && x.layer === 'pharma');
    expect(crit.map((x) => x.rule)).toEqual(expect.arrayContaining(['claim', 'off-label']));
    expect(f.every((x) => x.reason)).toBe(true); // every finding names its category or rule ID
    // Visible label text with no MLR approval: Blocked, "Needs MLR approval", queued for MLR (rule categories).
    for (const x of crit.filter((y) => y.rule === 'rule-mlr')) { expect(x.category).toBe('restricted'); expect(x.state).toBe('mlr_pending'); expect(x.message).toMatch(/^Needs MLR approval/); }
  });

  it('a held lease blocks a second batch; an expired lease is taken over (interrupted run resumes)', async () => {
    const db = await getDb();
    const [a] = await db.insert(schema.audits).values({ name: 'SAMPLE 2', startUrl: `${site.origin}/`, origin: site.origin, mode: 'list', pageLimit: 5, robotsNote: 'x' }).returning();
    await db.insert(schema.auditUrls).values([`/`, `/faq`].map((p, i) => ({ auditId: a.id, url: `${site.origin}${p}`, position: i })));
    await db.update(schema.audits).set({ status: 'running', leaseUntil: new Date(Date.now() + 60_000) }).where(eq(schema.audits.id, a.id));
    expect(await runBatch(a.id, { fetch })).toMatchObject({ busy: true, processed: 0 });
    await db.update(schema.audits).set({ leaseUntil: new Date(Date.now() - 1000) }).where(eq(schema.audits.id, a.id)); // crashed batch
    const r = await runBatch(a.id, { fetch });
    expect(r).toMatchObject({ processed: 2, finished: true });
  });

  it('createAudit refuses private targets and keeps list URLs in scope', async () => {
    await expect(createAudit({ startUrl: 'http://10.0.0.1/', mode: 'single' })).rejects.toThrow();
    const a = await createAudit({ startUrl: 'https://www.example.com/', mode: 'list', urls: ['https://www.example.com/a', 'https://example.com/b', 'https://other.example/c', 'not a url'] });
    const db = await getDb();
    const urls = await db.select().from(schema.auditUrls).where(eq(schema.auditUrls.auditId, a.id));
    expect(urls.map((u) => u.url).sort()).toEqual(['https://example.com/b', 'https://www.example.com/a']);
  });
});
