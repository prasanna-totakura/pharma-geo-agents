// Batched, resumable audit runner (serverless-friendly). Each call processes at most `maxUrls`
// URLs or `budgetMs`, saving after every page. A lease stops two batches running at once; an
// interrupted run shows as Paused and resumes from the next pending URL. Completed work is kept.
import { and, asc, eq, inArray, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { loadRobots, type Robots } from '@/lib/crawl/robots';
import { blockedAiCrawlers, siteIssues } from '@/lib/schema/siteChecks';
import { sitemapUrls } from '@/lib/crawl/sitemap';
import { crawlPage } from '@/lib/crawl/page';
import { sameSite, checkUrl } from '@/lib/crawl/guard';
import type { FetchOptions } from '@/lib/crawl/fetch';
import { suggestPageType } from '@/lib/llm';
import { logEvent, storePage, refreshFindings, siteScopeOf } from '@/lib/server/store';
import { pageContext } from '@/lib/server/context';
import { healthOf } from '@/lib/schema/health';
import { detectSiteType, isSiteType, SITE_TYPE_LABEL } from '@/lib/schema/rules';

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

/** The page limit counts pages that can still be analysed: excluded URLs (redirect duplicates, errors) free a slot,
 *  so a domain audit with limit 4 analyses 4 distinct pages when the site has them. Hard cap: 3 × limit URLs. */
async function addUrls(auditId: string, urls: string[], limit: number) {
  const db = await getDb();
  const existing = await db.select({ url: schema.auditUrls.url, position: schema.auditUrls.position, state: schema.auditUrls.state }).from(schema.auditUrls).where(eq(schema.auditUrls.auditId, auditId));
  // Also skip URLs already analysed as the target of a redirect (e.g. example.com/ → www.example.com/).
  const analysed = await db.select({ finalUrl: schema.pages.finalUrl }).from(schema.pages).where(eq(schema.pages.auditId, auditId));
  const have = new Set([...existing.map((e) => e.url.replace(/#.*$/, '')), ...analysed.map((p) => p.finalUrl.replace(/#.*$/, ''))]);
  let pos = existing.reduce((m, e) => Math.max(m, e.position), -1) + 1;
  const live = existing.filter((e) => e.state === 'pending' || e.state === 'done').length;
  const room = Math.min(limit - live, limit * 3 - existing.length);
  const add = [...new Set(urls.map((u) => u.replace(/#.*$/, '')))].filter((u) => !have.has(u)).slice(0, Math.max(room, 0));
  if (add.length) await db.insert(schema.auditUrls).values(add.map((url) => ({ auditId, url, position: pos++ })));
  return add.length;
}

const isHomeUrl = (u: string) => { try { return new URL(u).pathname.replace(/\/(index\.html?)?$/, '') === ''; } catch { return false; } };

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
      // Library X16: AI search crawlers blocked from the whole site (site-level check at finalize).
      await db.update(schema.audits).set({ robotsNote: robots.note, profile: { ...a.profile, aiCrawlersBlocked: blockedAiCrawlers(robots.txt) } }).where(eq(schema.audits.id, auditId));
      if (robots.unreachable) await logEvent(auditId, `Site not reachable: ${robots.unreachable}`, 'warn');
      else if (a.mode === 'domain' || a.mode === 'sitemap') {
        // Full Domain: the given sitemap + robots.txt sitemaps + /sitemap.xml, then homepage links. Sitemap: only the given sitemap.
        const given = (a.profile as { sitemapUrl?: string }).sitemapUrl;
        const sources = a.mode === 'sitemap' ? [given || `${a.origin}/sitemap.xml`] : [...new Set([...(given ? [given] : []), ...robots.sitemaps, `${a.origin}/sitemap.xml`])];
        const sm = await sitemapUrls(a.origin, sources, a.pageLimit, fo);
        const n = await addUrls(auditId, sm.urls.filter((u) => { try { checkUrl(u); return true; } catch { return fo.allowPrivateForTests ?? false; } }), a.pageLimit);
        await logEvent(auditId, `robots.txt: ${robots.note} Sitemap: ${sm.urls.length} URL(s) found, ${n} added (limit ${a.pageLimit}).${sm.notes.length ? ` ${sm.notes.join(' ')}` : ''}`, sm.notes.length && !sm.urls.length ? 'warn' : 'info');
      } else await logEvent(auditId, robots.unreachable ? `Site not reachable: ${robots.unreachable}` : `robots.txt: ${robots.note}`, robots.unreachable ? 'warn' : undefined);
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
      if (robots.unreachable) { await mark('error', `Site not reachable: ${robots.unreachable}`); continue; }
      if (!(await robots.isAllowed(next.url))) { await mark('skipped', 'Disallowed by robots.txt'); continue; }
      const r = await crawlPage(next.url, a.origin, profile, fo);
      if (!r.ok) {
        await mark(r.skipped ? 'skipped' : 'error', r.reason); await logEvent(auditId, `Skipped ${next.url}: ${r.reason}`, 'warn');
        if (a.mode === 'domain') await addUrls(auditId, [], a.pageLimit);
        continue;
      }
      // A URL that redirects (or canonicalises) to a page already analysed is a duplicate, not a new page.
      const dup = await db.select({ id: schema.pages.id }).from(schema.pages).where(and(eq(schema.pages.auditId, auditId), eq(schema.pages.finalUrl, r.page.finalUrl)));
      if (dup.length) {
        await mark('skipped', next.url.replace(/#.*$/, '') !== r.page.finalUrl ? `Redirects to ${r.page.finalUrl} (already analysed)` : 'Already analysed (reached earlier through a redirect)');
        await logEvent(auditId, `${next.url} redirects to ${r.page.finalUrl}, which is already analysed; counted once.`);
        if (a.mode === 'domain' && isHomeUrl(r.page.finalUrl)) await addUrls(auditId, r.page.links.filter((u) => sameSite(u, a.origin) && !/\.(pdf|jpe?g|png|gif|svg|zip|docx?|xlsx?|mp4)(\?|$)/i.test(u)), a.pageLimit);
        continue;
      }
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
      if (a.mode === 'domain' && isHomeUrl(r.page.finalUrl)) await addUrls(auditId, r.page.links.filter((u) => sameSite(u, a.origin) && !/\.(pdf|jpe?g|png|gif|svg|zip|docx?|xlsx?|mp4)(\?|$)/i.test(u)), a.pageLimit);
      await db.update(schema.audits).set({ leaseUntil: new Date(Date.now() + leaseMs), updatedAt: new Date() }).where(eq(schema.audits.id, auditId));
    }
    const c = await counts(auditId);
    const [cur] = await db.select({ status: schema.audits.status }).from(schema.audits).where(eq(schema.audits.id, auditId));
    if (c.pending === 0 && cur?.status === 'running') {
      if (c.done === 0) {
        // Nothing could be retrieved: the audit failed. It cannot be completed and is not used on the Dashboard.
        const why = await failReason(auditId);
        await db.update(schema.audits).set({ status: 'failed', leaseUntil: null, updatedAt: new Date() }).where(eq(schema.audits.id, auditId));
        await logEvent(auditId, `No pages retrieved. ${why}`, 'error');
        return { status: 'failed', processed, ...c, finished: true, note: why };
      }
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
  // Site type for the whole audit, from every page (deterministic). The analyst's choice, if any, is kept.
  const [au] = await db.select().from(schema.audits).where(eq(schema.audits.id, auditId));
  if (au) {
    const sig = await db.select({ url: schema.pages.finalUrl, pageType: schema.pages.pageType, audience: schema.pages.audience, title: schema.pages.title, text: schema.pages.text, markup: schema.pages.existingJsonld }).from(schema.pages).where(eq(schema.pages.auditId, auditId));
    const d = detectSiteType(sig, au.origin);
    if (au.profile.siteTypeDetected !== d.siteType || au.profile.siteTypeReason !== d.reason) {
      await db.update(schema.audits).set({ profile: { ...au.profile, siteTypeDetected: d.siteType, siteTypeReason: d.reason } }).where(eq(schema.audits.id, auditId));
      if (!isSiteType(au.profile.siteType)) await logEvent(auditId, `Site type detected: ${SITE_TYPE_LABEL[d.siteType]} (${d.siteType}). ${d.reason}`);
    }
  }
  const pages = await db.select({ id: schema.pages.id, existing: schema.pages.existingJsonld, geo: schema.pages.geo }).from(schema.pages).where(eq(schema.pages.auditId, auditId));
  // Site-level checks (X7, X16) are reported once, on the page that carries the site-wide items.
  const blocked = au?.profile.aiCrawlersBlocked ?? [];
  const site = siteIssues(blocked.length ? blocked.map((b) => `User-agent: ${b}\nDisallow: /`).join('\n\n') : undefined,
    pages.map((p) => ({ tagManager: (p.geo as { tagManager?: boolean }).tagManager, ldBlocks: (p.geo as { ldBlocks?: number }).ldBlocks ?? (p.existing ? 1 : 0) })));
  let siteDone = false;
  for (const p of pages) {
    const ctx = await pageContext(p.id);
    if (!ctx) continue;
    const here = !siteDone && (await siteScopeOf(p.id));
    if (here) siteDone = true;
    await refreshFindings(p.id, ctx, here ? site : []);
    await db.update(schema.pages).set({ health: healthOf(ctx, p.existing, { siteScope: await siteScopeOf(p.id) }) as unknown as Record<string, unknown> }).where(eq(schema.pages.id, p.id));
  }
}

/** Plain-language reason why no page was retrieved (from the first excluded URL). */
export async function failReason(auditId: string) {
  const db = await getDb();
  const [a] = await db.select({ startUrl: schema.audits.startUrl, robotsNote: schema.audits.robotsNote }).from(schema.audits).where(eq(schema.audits.id, auditId));
  const urls = await db.select().from(schema.auditUrls).where(eq(schema.auditUrls.auditId, auditId)).orderBy(asc(schema.auditUrls.position));
  const first = urls.find((u) => u.state !== 'done' && u.reason);
  if (!first) return urls.length ? 'No page could be analysed.' : 'No URLs in scope.';
  const label = first.url === a?.startUrl ? 'Start URL' : 'URL';
  if (/^Disallowed by robots/i.test(first.reason ?? '')) return `${label} is disallowed by robots.txt, so it was not crawled.`;
  const r = (first.reason ?? '').replace(/^Site not reachable: /, '');
  return `${label} could not be retrieved. ${r.charAt(0).toUpperCase()}${r.slice(1)}`;
}

export async function pauseAudit(auditId: string) {
  const db = await getDb();
  const [a] = await db.update(schema.audits).set({ status: 'paused', updatedAt: new Date() }).where(and(eq(schema.audits.id, auditId), inArray(schema.audits.status, ['queued', 'running']))).returning();
  if (a) await logEvent(auditId, 'Paused by the analyst. Completed pages are kept.');
  return !!a;
}

/** Shown status: a 'running' audit with no live lease and no activity for 2 minutes was interrupted → Paused.
 *  An older audit that finished with 0 pages analysed shows as Failed (`analysed` = pages stored). */
export function displayStatus(a: { status: string; leaseUntil: Date | null; updatedAt: Date }, analysed?: number) {
  if ((a.status === 'review' || a.status === 'complete') && analysed === 0) return 'failed';
  if (a.status === 'running' && (!a.leaseUntil || a.leaseUntil < new Date()) && Date.now() - new Date(a.updatedAt).getTime() > 120_000) return 'paused';
  return a.status;
}
export const STATUS_LABEL: Record<string, string> = { queued: 'Draft', running: 'In progress', paused: 'Paused', review: 'Review pending', complete: 'Completed', failed: 'Failed' };
