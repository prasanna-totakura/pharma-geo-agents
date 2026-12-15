// Batched, resumable audit runner (serverless-friendly). Each call processes at most `maxUrls`
// URLs or `budgetMs`, saving after every page. A lease stops two batches running at once; an
// interrupted run shows as Paused and resumes from the next pending URL. Completed work is kept.
import { and, asc, eq, inArray, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { loadRobots, type Robots } from '@/lib/crawl/robots';
import { sitemapUrls } from '@/lib/crawl/sitemap';
import { crawlPage } from '@/lib/crawl/page';
import { sameSite, checkUrl } from '@/lib/crawl/guard';
import type { FetchOptions } from '@/lib/crawl/fetch';
import { suggestPageType } from '@/lib/llm';
import { logEvent, storePage, refreshFindings } from '@/lib/server/store';
import { pageContext } from '@/lib/server/context';
import { healthOf } from '@/lib/schema/health';

export type BatchResult = { status: string; processed: number; pending: number; done: number; skipped: number; busy?: boolean; finished?: boolean; note?: string };
type RunOpts = { maxUrls?: number; budgetMs?: number; leaseMs?: number; fetch?: FetchOptions };

const robotsCache = new Map<string, { at: number; r: Robots }>();
async function robotsFor(origin: string, o: FetchOptions) {
  const hit = robotsCache.get(origin);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.r;
  const r = await loadRobots(origin, o);
  robotsCache.set(origin, { at: Date.now(), r });
  return r;
}

async function counts(auditId: string) {
  const db = await getDb();
  const rows = await db.select({ state: schema.auditUrls.state, n: sql<number>`count(*)::int` }).from(schema.auditUrls).where(eq(schema.auditUrls.auditId, auditId)).groupBy(schema.auditUrls.state);
  const c = Object.fromEntries(rows.map((r) => [r.state, Number(r.n)]));
  return { pending: c.pending ?? 0, done: c.done ?? 0, skipped: (c.skipped ?? 0) + (c.error ?? 0) };
}

async function addUrls(auditId: string, urls: string[], limit: number) {
  const db = await getDb();
  const existing = await db.select({ url: schema.auditUrls.url, position: schema.auditUrls.position }).from(schema.auditUrls).where(eq(schema.auditUrls.auditId, auditId));
  const have = new Set(existing.map((e) => e.url));
  let pos = existing.reduce((m, e) => Math.max(m, e.position), -1) + 1;
  const room = limit - existing.length;
  const add = [...new Set(urls)].filter((u) => !have.has(u)).slice(0, Math.max(room, 0));
  if (add.length) await db.insert(schema.auditUrls).values(add.map((url) => ({ auditId, url, position: pos++ })));
  return add.length;
}

export async function runBatch(auditId: string, o: RunOpts = {}): Promise<BatchResult> {
  const maxUrls = o.maxUrls ?? 3, budgetMs = o.budgetMs ?? 40_000, leaseMs = o.leaseMs ?? 90_000, fo = o.fetch ?? {};
  const t0 = Date.now();
  const db = await getDb();
  // Acquire the lease (atomic conditional update; works on Neon HTTP without transactions).
  const now = new Date();
  const [a] = await db.update(schema.audits).set({ leaseUntil: new Date(now.getTime() + leaseMs), status: 'running', updatedAt: now })
    .where(and(eq(schema.audits.id, auditId), inArray(schema.audits.status, ['queued', 'running', 'paused']), or(isNull(schema.audits.leaseUntil), lt(schema.audits.leaseUntil, now))))
    .returning();
  if (!a) {
    const [cur] = await db.select().from(schema.audits).where(eq(schema.audits.id, auditId));
    if (!cur) throw new Error('Audit not found.');
    return { status: cur.status, processed: 0, ...(await counts(auditId)), busy: cur.status === 'running', note: cur.status === 'running' ? 'Another batch is running.' : undefined };
  }
  // Only one audit runs at a time: pause any other running audit.
  const others = await db.update(schema.audits).set({ status: 'paused', updatedAt: now }).where(and(ne(schema.audits.id, auditId), eq(schema.audits.status, 'running'))).returning({ id: schema.audits.id });
  for (const x of others) await logEvent(x.id, 'Paused because another audit started.');

  let processed = 0;
  try {
    const robots = await robotsFor(a.origin, fo);
    if (!a.robotsNote) {
      await db.update(schema.audits).set({ robotsNote: robots.note }).where(eq(schema.audits.id, auditId));
      if (a.mode === 'domain') {
        const sm = await sitemapUrls(a.origin, robots.sitemaps, a.pageLimit, fo);
        const n = await addUrls(auditId, sm.filter((u) => { try { checkUrl(u); return true; } catch { return fo.allowPrivateForTests ?? false; } }), a.pageLimit);
        await logEvent(auditId, `robots.txt: ${robots.note} Sitemap: ${sm.length} URL(s) found, ${n} added (limit ${a.pageLimit}).`);
      } else await logEvent(auditId, `robots.txt: ${robots.note}`);
    }
    let profile = a.profile;
    while (processed < maxUrls && Date.now() - t0 < budgetMs) {
      const [cur] = await db.select({ status: schema.audits.status }).from(schema.audits).where(eq(schema.audits.id, auditId));
      if (cur?.status !== 'running') break; // paused by the user mid-batch
      const [next] = await db.select().from(schema.auditUrls).where(and(eq(schema.auditUrls.auditId, auditId), eq(schema.auditUrls.state, 'pending'))).orderBy(asc(schema.auditUrls.position)).limit(1);
      if (!next) break;
      const mark = (state: string, reason?: string) => db.update(schema.auditUrls).set({ state, reason: reason ?? null, attemptedAt: new Date() }).where(eq(schema.auditUrls.id, next.id));
      processed++;
      if (!sameSite(next.url, a.origin)) { await mark('skipped', 'Outside the domains in scope'); continue; }
      if (!robots.isAllowed(next.url)) { await mark('skipped', 'Disallowed by robots.txt'); continue; }
      const r = await crawlPage(next.url, a.origin, profile, fo);
      if (!r.ok) { await mark(r.skipped ? 'skipped' : 'error', r.reason); await logEvent(auditId, `Skipped ${next.url}: ${r.reason}`, 'warn'); continue; }
      let llmNote: string | undefined;
      if (r.page.pageType === 'Other') {
        const s = await suggestPageType(r.page.finalUrl, r.page.segments);
        if (s.pageType) { r.page.pageType = s.pageType; llmNote = s.note; }
      }
      // Learn the brand profile from the first page that shows it (shown to the analyst as pre-filled).
      if ((!profile.brand && r.page.detectedBrand) || (!profile.molecule && r.page.evidence['Drug.nonProprietaryName'])) {
        profile = { ...profile, brand: profile.brand ?? r.page.detectedBrand, molecule: profile.molecule ?? r.page.evidence['Drug.nonProprietaryName']?.value };
        await db.update(schema.audits).set({ profile }).where(eq(schema.audits.id, auditId));
      }
      await storePage(auditId, a.origin, r.page, profile, llmNote);
      await mark('done');
      if (a.mode === 'domain') await addUrls(auditId, r.page.links.filter((u) => sameSite(u, a.origin) && !/\.(pdf|jpe?g|png|gif|svg|zip|docx?|xlsx?|mp4)(\?|$)/i.test(u)), a.pageLimit);
      await db.update(schema.audits).set({ leaseUntil: new Date(Date.now() + leaseMs), updatedAt: new Date() }).where(eq(schema.audits.id, auditId));
    }
    const c = await counts(auditId);
    const [cur] = await db.select({ status: schema.audits.status }).from(schema.audits).where(eq(schema.audits.id, auditId));
    if (c.pending === 0 && cur?.status === 'running') {
      await finalize(auditId);
      await db.update(schema.audits).set({ status: 'review', leaseUntil: null, updatedAt: new Date() }).where(eq(schema.audits.id, auditId));
      await logEvent(auditId, `Retrieval and validation finished: ${c.done} page(s) analysed, ${c.skipped} excluded. Review pending.`);
      return { status: 'review', processed, ...c, finished: true };
    }
    return { status: cur?.status ?? 'running', processed, ...c };
  } finally {
    await db.update(schema.audits).set({ leaseUntil: null }).where(eq(schema.audits.id, auditId));
  }
}

/** After retrieval: re-validate every page with site-wide context (shared @ids, product page) and compute health. */
export async function finalize(auditId: string) {
  const db = await getDb();
  const pages = await db.select({ id: schema.pages.id, existing: schema.pages.existingJsonld }).from(schema.pages).where(eq(schema.pages.auditId, auditId));
  for (const p of pages) {
    const ctx = await pageContext(p.id);
    if (!ctx) continue;
    await refreshFindings(p.id, ctx);
    await db.update(schema.pages).set({ health: healthOf(ctx, p.existing) as unknown as Record<string, unknown> }).where(eq(schema.pages.id, p.id));
  }
}

export async function pauseAudit(auditId: string) {
  const db = await getDb();
  const [a] = await db.update(schema.audits).set({ status: 'paused', updatedAt: new Date() }).where(and(eq(schema.audits.id, auditId), inArray(schema.audits.status, ['queued', 'running']))).returning();
  if (a) await logEvent(auditId, 'Paused by the analyst. Completed pages are kept.');
  return !!a;
}

/** Shown status: a 'running' audit with no live lease and no activity for 2 minutes was interrupted → Paused. */
export function displayStatus(a: { status: string; leaseUntil: Date | null; updatedAt: Date }) {
  if (a.status === 'running' && (!a.leaseUntil || a.leaseUntil < new Date()) && Date.now() - new Date(a.updatedAt).getTime() > 120_000) return 'paused';
  return a.status;
}
export const STATUS_LABEL: Record<string, string> = { queued: 'Draft', running: 'In progress', paused: 'Paused', review: 'Review pending', complete: 'Completed', failed: 'Failed' };
