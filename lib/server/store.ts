// Persistence helpers shared by the generator (single page) and audits. Server only.
import { and, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import type { CrawledPage } from '@/lib/crawl/page';
import { validate } from '@/lib/schema/validator';
import type { PageContext, Severity } from '@/lib/schema/types';
import { libraryChecks } from '@/lib/schema/checker';
import { ownerOf } from '@/lib/schema/severity';
import type { SiteIssue } from '@/lib/schema/siteChecks';
import { checkUrl } from '@/lib/crawl/guard';
import { config } from '@/lib/config';
import { coverageFindings } from '@/lib/schema/coverage';
import RULES from '@/config/rules.json';

/** Category and library rule ID for a validator check (config/rules.json validatorRules). */
const VRULES = RULES.validatorRules as unknown as Record<string, { category?: string; rule?: string }>;
/** Checks the rule categories own on audit pages (reported once, with the category's level). */
const OWNED = new Set(['page-no-main-entity']);

export type AuditMode = 'single' | 'list' | 'domain' | 'sitemap';

export async function createAudit(input: { name?: string; startUrl: string; mode: AuditMode; urls?: string[]; pageLimit?: number; profile?: { brand?: string; molecule?: string; organisation?: string; market?: string; siteType?: string; domains?: string[]; sitemapUrl?: string } }) {
  const start = checkUrl(input.startUrl);
  const origin = start.origin;
  const db = await getDb();
  const pageLimit = Math.min(Math.max(input.pageLimit ?? config.pageLimit(), 1), 200);
  const [a] = await db.insert(schema.audits).values({
    name: input.name?.trim() || `${start.hostname} · ${input.mode === 'single' ? 'single page' : input.mode === 'list' ? 'URL list' : input.mode === 'sitemap' ? 'sitemap' : 'full domain'}`,
    startUrl: start.toString(), origin, mode: input.mode, pageLimit, profile: input.profile ?? {}, status: 'queued',
  }).returning();
  // Sitemap scope audits only the sitemap's pages: the homepage is not queued unless the sitemap lists it.
  const urls = input.mode === 'list' ? (input.urls ?? []) : input.mode === 'sitemap' ? [] : [start.toString()];
  const clean = [...new Set(urls.map((u) => { try { const x = checkUrl(u); const h = x.hostname.replace(/^www\./, ''); return x.origin === origin || h === start.hostname.replace(/^www\./, '') || (input.profile?.domains ?? []).some((d) => h === d || h.endsWith(`.${d}`)) ? x.toString() : null; } catch { return null; } }).filter(Boolean) as string[])].slice(0, pageLimit);
  if (clean.length) await db.insert(schema.auditUrls).values(clean.map((url, position) => ({ auditId: a.id, url, position })));
  await logEvent(a.id, `Audit created (${input.mode}, limit ${pageLimit}).`);
  return a;
}

export async function logEvent(auditId: string | null, message: string, level: 'info' | 'warn' | 'error' = 'info') {
  const db = await getDb();
  await db.insert(schema.events).values({ auditId, message, level });
}

export const ctxFromPage = (p: CrawledPage, origin: string, profile: PageContext['profile'], productUrl?: string): PageContext => ({
  url: p.finalUrl, origin, pageType: p.pageType, audience: p.audience, title: p.title, h1: p.h1, text: p.text,
  crumbs: p.crumbs, faq: p.faq, evidence: p.evidence, profile, productUrl,
});

/** Store a crawled page and the findings for its current schema (replaces an earlier copy of the same URL). */
export async function storePage(auditId: string, origin: string, p: CrawledPage, profile: PageContext['profile'], llmNote?: string) {
  const db = await getDb();
  const old = await db.select({ id: schema.pages.id }).from(schema.pages).where(and(eq(schema.pages.auditId, auditId), eq(schema.pages.finalUrl, p.finalUrl)));
  for (const o of old) await db.delete(schema.pages).where(eq(schema.pages.id, o.id));
  const [row] = await db.insert(schema.pages).values({
    auditId, url: p.url, finalUrl: p.finalUrl, httpStatus: p.status, pageType: p.pageType, audience: p.audience,
    classifiedBy: llmNote ? 'llm' : 'rules', title: p.title, h1: p.h1, text: p.text.slice(0, 50_000), crumbs: p.crumbs, faq: p.faq,
    existingJsonld: p.existingJsonld, evidence: p.evidence, segments: p.segments.map(({ id, selector, text }) => ({ id, selector, text })),
    geo: { classifyReason: p.classifyReason, llmNote: llmNote ?? null, h1Count: p.h1Count, ldBlocks: p.ldBlocks, tagManager: !!p.tagManager },
  }).returning();
  await refreshFindings(row.id, ctxFromPage(p, origin, profile));
  return row;
}

/** Re-validate the page's current schema and replace its open findings (decisions on findings are kept by key). */
export async function refreshFindings(pageId: string, ctx: PageContext, site: SiteIssue[] = []) {
  const db = await getDb();
  const [p] = await db.select().from(schema.pages).where(eq(schema.pages.id, pageId));
  const prev = await db.select().from(schema.findings).where(eq(schema.findings.pageId, pageId));
  const keep = new Map(prev.filter((f) => f.state !== 'open').map((f) => [f.key, f.state]));
  await db.delete(schema.findings).where(eq(schema.findings.pageId, pageId));
  const r = p.existingJsonld ? validate(p.existingJsonld, { ctx }) : null;
  // The library checks the checker adds (Part 27 anti-patterns), on the current schema too.
  const extra = p.existingJsonld ? libraryChecks(p.existingJsonld, ctx) : [];
  const rows: (typeof schema.findings.$inferInsert)[] = [...(r?.findings ?? []), ...extra].filter((f) => (f.severity !== 'note' || f.layer === 'pharma') && !OWNED.has(f.rule)).map((f) => ({
    auditId: p.auditId, pageId, key: f.id, rule: f.rule, severity: f.severity, layer: f.layer, message: f.message, path: f.path,
    why: f.why ?? null, fix: f.fix ?? null, category: f.category ?? VRULES[f.rule]?.category ?? null, reason: f.reason ?? null,
    state: keep.get(f.id) ?? (f.pending ? 'mlr_pending' : 'open'),
  }));
  // Page-level findings: no structured data, and each missing recommended type (with its page evidence).
  // Site-wide types (Organization, WebSite) are judged on the homepage when the audit has one.
  const siteScope = await siteScopeOf(pageId);
  const cov = coverageFindings(ctx, p.existingJsonld, { siteScope });
  for (const c of cov) rows.push({
    auditId: p.auditId, pageId, key: c.key, rule: c.rule, severity: c.severity, layer: c.layer, message: c.message, path: c.path,
    why: c.why, fix: null, category: c.category ?? null, reason: c.reason ?? null, state: keep.get(c.key) ?? c.state ?? 'open',
  });
  for (const x of site) rows.push({
    auditId: p.auditId, pageId, key: `site:${x.rule}`, rule: x.rule, severity: x.level, layer: 'crawl', message: x.message, path: 'Site',
    why: `Library Part 27, ${x.antiPattern}.`, fix: null, category: null, reason: x.reason, state: keep.get(`site:${x.rule}`) ?? 'open',
  });
  // Who must act (Part E): Restricted → MLR, other Blocked → Not exportable, the rest → SEO.
  for (const x of rows) x.owner = ownerOf({ severity: x.severity as Severity, category: x.category, state: x.state ?? 'open' });
  // A property that is Not allowed is reported once, by the rule categories (not also as "not a Schema.org property").
  const notAllowed = new Set(cov.filter((c) => c.rule === 'rule-not-allowed').map((c) => c.path.split('.').pop()));
  const final = rows.filter((x) => !(x.rule === 'prop-not-allowed' && notAllowed.has(String(x.path).split(' › ').pop())));
  if (final.length) await db.insert(schema.findings).values(final);
  return r;
}

/** Site-wide items (Organization, WebSite) are judged on the homepage when the audit has one; else on every page. */
export async function siteScopeOf(pageId: string): Promise<boolean> {
  const db = await getDb();
  const [p] = await db.select({ auditId: schema.pages.auditId, finalUrl: schema.pages.finalUrl }).from(schema.pages).where(eq(schema.pages.id, pageId));
  if (!p) return true;
  const [a] = await db.select({ mode: schema.audits.mode }).from(schema.audits).where(eq(schema.audits.id, p.auditId));
  const home = (u: string) => { try { return new URL(u).pathname.replace(/\/$/, '') === ''; } catch { return false; } };
  if (a?.mode === 'single' || home(p.finalUrl)) return true;
  const sib = await db.select({ url: schema.pages.finalUrl }).from(schema.pages).where(eq(schema.pages.auditId, p.auditId));
  return !sib.some((x) => home(x.url));
}

/** Re-validate one page with site context and recompute its schema health. */
export async function recomputePage(pageId: string) {
  const { pageContext } = await import('./context');
  const { healthOf } = await import('@/lib/schema/health');
  const db = await getDb();
  const ctx = await pageContext(pageId);
  if (!ctx) return;
  await refreshFindings(pageId, ctx);
  const [p] = await db.select({ existing: schema.pages.existingJsonld }).from(schema.pages).where(eq(schema.pages.id, pageId));
  await db.update(schema.pages).set({ health: healthOf(ctx, p.existing, { siteScope: await siteScopeOf(pageId) }) as unknown as Record<string, unknown> }).where(eq(schema.pages.id, pageId));
}

/** Decisions may change until the audit is completed. */
export async function auditEditable(auditId: string) {
  const db = await getDb();
  const [a] = await db.select({ status: schema.audits.status }).from(schema.audits).where(eq(schema.audits.id, auditId));
  return !!a && a.status !== 'complete';
}
