// Audit summary: per-page status + schema health, site metrics, GEO readiness (computed from crawled data).
import { asc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { pageStatus, STATUS_CLASS, type PageStatus } from '@/lib/schema/score';
import { HEALTH_VERSION, siteHealth, type Health } from '@/lib/schema/health';
import { recommend } from '@/lib/schema/generator';
import { nodesOf, topNodes, typesOf, type JsonObj } from '@/lib/schema/jsonld';
import { APPROVAL_TYPES, isGatedField as isGated, isPageType } from '@/lib/schema/repository.config';
import { displayStatus, failReason, finalize, STATUS_LABEL } from './run';
import type { Audience, PageContext, Severity } from '@/lib/schema/types';
import { typeStates } from '@/lib/schema/coverage';
/** First sentence of a finding, cut at a word boundary, for the type-state summary. */
const shortMsg = (m: string) => { const s = m.split(/(?<=\.)\s/)[0].replace(/\.$/, ''); return s.length <= 160 ? s : `${s.slice(0, 160).replace(/\s+\S*$/, '')}…`; };

/** `na`: the check does not apply to the pages in scope; it is shown but not counted in the GEO percentage. */
export type GeoCheck = { key: string; desc: string; state: 'pass' | 'warn' | 'fail' | 'na'; detail: string };

const KEY_PAGES = new Set(['Branded medicine', 'Prescribing information', 'Safety information', 'HCP resource', 'Disease education', 'Clinical study']);
const CLOSED = new Set(['resolved', 'accepted', 'mlr_approved']);
const parse = (s: string): unknown => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

export async function auditSummary(auditId: string) {
  const db = await getDb();
  const [audit] = await db.select().from(schema.audits).where(eq(schema.audits.id, auditId));
  if (!audit) return null;
  const urls = await db.select().from(schema.auditUrls).where(eq(schema.auditUrls.auditId, auditId)).orderBy(asc(schema.auditUrls.position));
  let pages = await db.select().from(schema.pages).where(eq(schema.pages.auditId, auditId));
  // Saved audits from an earlier version: recompute findings and health once (crawled data is kept).
  if (pages.length && audit.status !== 'running' && pages.some((p) => (p.health as { v?: number })?.v !== HEALTH_VERSION)) {
    await finalize(auditId);
    pages = await db.select().from(schema.pages).where(eq(schema.pages.auditId, auditId));
  }
  const pos = new Map(urls.map((u) => [u.url.replace(/#.*$/, ''), u.position]));
  pages.sort((x, y) => (pos.get(x.url) ?? 999) - (pos.get(y.url) ?? 999));
  const findings = await db.select().from(schema.findings).where(eq(schema.findings.auditId, auditId));
  const decisions = await db.select().from(schema.decisions).where(eq(schema.decisions.auditId, auditId));
  const events = await db.select().from(schema.events).where(eq(schema.events.auditId, auditId)).orderBy(asc(schema.events.id));

  const pageRows = pages.map((p) => {
    const fs = findings.filter((f) => f.pageId === p.id);
    // Status uses findings from the latest crawl that are still actionable: an accepted technical risk or an
    // MLR approval (critical needs a reference note) is a human decision; anything else resolves only on re-crawl.
    const status: PageStatus = pageStatus(fs.filter((f) => !CLOSED.has(f.state)).map((f) => ({ layer: f.layer as never, severity: f.severity as Severity })), !!p.existingJsonld.trim());
    const stored = (p.health && 'rows' in p.health ? p.health : null) as Health | null;
    // Not measured: no expected property (nothing on the page evidences a recommended type).
    const health = stored && stored.expected > 0 ? stored : null;
    const ctx: PageContext = {
      url: p.finalUrl, origin: audit.origin, pageType: p.pageType, audience: p.audience as Audience, title: p.title, h1: p.h1, text: '',
      crumbs: p.crumbs, faq: p.faq, evidence: p.evidence as PageContext['evidence'], profile: audit.profile,
    };
    const rec = recommend(ctx);
    const present = new Set(nodesOf(parse(p.existingJsonld)).flatMap(({ n }) => typesOf(n)));
    const issuesByType: Record<string, string[]> = {};
    for (const f of fs) if (f.layer !== 'google' && f.severity !== 'info' && !CLOSED.has(f.state) && !f.rule.startsWith('missing-type') && f.rule !== 'no-markup')
      for (const t of present) if (new RegExp(`\\b${t}\\b`).test(f.message)) (issuesByType[t] ??= []).push(shortMsg(f.message));
    const types = typeStates(ctx, p.existingJsonld, issuesByType);
    // Approval-type entities count as a gap only once MLR has approved their source value (typeStates applies this).
    const missing = types.filter((t) => t.state === 'Missing · recommended').map((t) => t.type);
    void APPROVAL_TYPES; void isPageType;
    return {
      id: p.id, url: p.finalUrl, path: new URL(p.finalUrl).pathname || '/', title: p.title, pageType: p.pageType, audience: p.audience, typeConfirmed: p.typeConfirmed,
      status, statusClass: STATUS_CLASS[status], score: p.score, health, recommended: rec, missing, present: [...present], types,
      reqUrl: p.url, ldBlocks: (p.geo as { ldBlocks?: number }).ldBlocks ?? (p.existingJsonld.trim() ? 1 : 0), existingJsonld: p.existingJsonld, h1: p.h1, classifyReason: (p.geo as { classifyReason?: string }).classifyReason ?? '',
      evidence: Object.entries(p.evidence as Record<string, { value: string; selector: string; source: string; section?: string }>).map(([key, e]) => ({ key, value: e.value, selector: e.selector, source: e.source, section: e.section })),
          gated: Object.entries(p.evidence as Record<string, { value: string; source: string; note?: string; section?: string }>)
        .filter(([k, e]) => e?.value && isGated(k.split('.')[0], k.split('.')[1])).map(([key, e]) => ({ key, value: e.value, source: e.source, note: e.note, section: e.section })),
      counts: (['critical', 'high', 'medium', 'low'] as Severity[]).map((s) => fs.filter((f) => f.severity === s && !CLOSED.has(f.state)).length),
    };
  });
  const site = siteHealth(pageRows.filter((p) => p.health).map((p) => ({ id: p.id, health: p.health! })));
  let prim = 0, have = 0;
  for (const p of pageRows) for (const t of p.types.filter((x) => x.role === 'primary')) { prim++; if (!t.state.startsWith('Missing') && !(t.state === 'Present · needs correction' && !p.present.includes(t.type))) have++; }
  const geo = geoChecks(pages, findings, urls);
  const counted = geo.filter((g) => g.state !== 'na');
  const shown = displayStatus(audit, pages.length);
  const open = findings.filter((f) => f.severity !== 'info' && !CLOSED.has(f.state));
  const undecided = findings.filter((f) => f.state === 'open' && f.severity !== 'info').length;
  return {
    audit: { ...audit, displayStatus: shown, statusLabel: STATUS_LABEL[shown], failReason: shown === 'failed' ? await failReason(auditId) : null },
    urls, pages: pageRows, findings, decisions, events,
    metrics: {
      pages: pages.length, health: site.expected ? site.pct : null, healthCorrect: site.correct, healthExpected: site.expected,
      keyTypeCoverage: prim ? Math.round((have / prim) * 100) : null,
      bySeverity: Object.fromEntries((['critical', 'high', 'medium', 'low'] as Severity[]).map((s) => [s, open.filter((f) => f.severity === s).length])),
      blocked: pageRows.filter((p) => p.status === 'Blocked – medical conflict').length,
      opportunities: pageRows.reduce((n, p) => n + p.missing.length, 0), noMarkup: pageRows.filter((p) => p.status === 'No markup').length,
      geo: counted.length ? Math.round((counted.filter((g) => g.state === 'pass').length / counted.length) * 100) : null, geoCounted: counted.length, geoPassed: counted.filter((g) => g.state === 'pass').length, undecided,
      decided: findings.filter((f) => f.severity !== 'info' && f.state !== 'open').length, decidable: findings.filter((f) => f.severity !== 'info').length,
      mlrQueue: findings.filter((f) => f.layer === 'pharma' && (f.state === 'open' || f.state === 'mlr_pending')).length,
    },
    siteRows: site.siteRows, site: { pct: site.expected ? site.pct : null, correct: site.correct, expected: site.expected, present: site.present, siteRows: site.siteRows }, geo,
  };
}

function geoChecks(pages: (typeof schema.pages.$inferSelect)[], findings: (typeof schema.findings.$inferSelect)[], urls: (typeof schema.auditUrls.$inferSelect)[]): GeoCheck[] {
  if (!pages.length) return [];
  const n = pages.length;
  const rule = (r: string[]) => findings.filter((f) => r.includes(f.rule));
  const withMarkup = pages.filter((p) => p.existingJsonld.trim());
  const nodes = pages.map((p) => ({ p, tops: topNodes(parse(p.existingJsonld)), all: nodesOf(parse(p.existingJsonld)).map((x) => x.n) }));
  const orgIds = new Set<string>(), orgNames = new Set<string>(), drugIds = new Set<string>();
  for (const { all } of nodes) for (const x of all) {
    const t = typesOf(x);
    if (t.includes('Organization') && Object.keys(x).length > 1) { if (x['@id']) orgIds.add(String(x['@id'])); if (x.name) orgNames.add(String(x.name).toLowerCase()); }
    if (t.includes('Drug') && x['@id']) drugIds.add(String(x['@id']));
  }
  const pageNode = (tops: JsonObj[]) => tops.find((t) => typesOf(t).some(isPageType));
  const canon = nodes.filter(({ tops }) => pageNode(tops));
  const aligned = canon.filter(({ p, tops }) => { const pn = pageNode(tops)!; return [pn.url, pn['@id']].some((v) => typeof v === 'string' && v.replace(/#.*$/, '').replace(/\/$/, '') === p.finalUrl.replace(/\/$/, '')); });
  const key = nodes.filter(({ p }) => KEY_PAGES.has(p.pageType));
  const keyMain = key.filter(({ tops }) => { const pn = pageNode(tops); return pn && (pn.mainEntity || pn.about); });
  const reviewPages = pages.filter((p) => (p.evidence as Record<string, unknown>)['MedicalWebPage.lastReviewed'] || (p.evidence as Record<string, unknown>)['MedicalWebPage.reviewedBy']);
  const reviewOk = reviewPages.filter((p) => /lastReviewed|reviewedBy/.test(p.existingJsonld));
  const oneH1 = pages.filter((p) => (p.geo as { h1Count?: number }).h1Count === 1);
  const skippedGated = urls.filter((u) => /Login-gated/.test(u.reason ?? '')).length;
  const thin = pages.filter((p) => p.text.length < 300);
  const bad = (l: number) => (l === 0 ? 'pass' : 'fail') as GeoCheck['state'];
  const none = !withMarkup.length;
  const NA = 'No structured data on any page in scope, so this check cannot be tested.';
  const drugPages = pages.filter((p) => ['Branded medicine', 'Prescribing information', 'Safety information', 'HCP resource'].includes(p.pageType));
  return [
    { key: 'Crawl access', desc: 'Pages return HTTP 200 with their content in the server HTML, and robots rules allow crawling.', state: urls.some((u) => u.state === 'error') || thin.length ? 'warn' : 'pass', detail: `${n} page(s) retrieved; ${urls.filter((u) => u.state !== 'done' && u.state !== 'pending').length} excluded${skippedGated ? ` (${skippedGated} login-gated, skipped by design)` : ''}.${thin.length ? ` ${thin.length} page(s) have almost no text in the server HTML (content is likely rendered by JavaScript or behind a bot check): ${thin.map((p) => new URL(p.finalUrl).pathname).join(', ')}.` : ''}` },
    { key: 'Raw HTML availability', desc: 'JSON-LD is in the server HTML, not only injected by JavaScript or a tag manager.', state: withMarkup.length === n ? 'pass' : withMarkup.length ? 'warn' : 'fail', detail: `${withMarkup.length} of ${n} page(s) have JSON-LD in the server HTML. Markup added later by JavaScript is not seen by many crawlers.` },
    { key: 'Canonical alignment', desc: 'The page node url / @id matches the canonical URL.', state: none ? 'na' : canon.length ? (aligned.length === canon.length ? 'pass' : 'warn') : 'fail', detail: none ? NA : canon.length ? `${aligned.length} of ${canon.length} page node(s) aligned.` : 'The markup has no page node (WebPage / MedicalWebPage).' },
    { key: 'Parseable markup', desc: 'Every JSON-LD block parses.', state: none ? 'na' : bad(rule(['json-invalid']).length), detail: none ? NA : rule(['json-invalid']).length ? `${rule(['json-invalid']).length} block(s) fail to parse.` : `All blocks on ${withMarkup.length} page(s) parse.` },
    { key: 'Consistent organisation entity', desc: 'One Organization @id with one name across the site.', state: none ? 'na' : orgIds.size > 1 || orgNames.size > 1 || rule(['id-conflict']).length ? 'fail' : orgIds.size ? 'pass' : 'warn', detail: none ? NA : orgIds.size || orgNames.size ? `${orgIds.size} @id(s), ${orgNames.size} name(s).` : 'No Organization entity with an @id in the markup.' },
    { key: 'Main entity declared', desc: 'Key pages say what they are about (mainEntity / about).', state: key.length ? (keyMain.length === key.length ? 'pass' : keyMain.length ? 'warn' : 'fail') : 'na', detail: key.length ? `${keyMain.length} of ${key.length} key medical page(s) declare a main entity.` : 'Not applicable: no key medical pages (medicine, safety, HCP, condition, trial) in scope.' },
    { key: 'Review transparency', desc: 'A visible medical review is reflected in lastReviewed / reviewedBy.', state: reviewPages.length ? (reviewOk.length === reviewPages.length ? 'pass' : 'warn') : 'na', detail: reviewPages.length ? `${reviewOk.length} of ${reviewPages.length} page(s) with a visible review date reflect it.` : 'Not applicable: no visible review date or reviewer on the pages in scope.' },
    { key: 'Markup matches visible content', desc: 'No hidden or contradicting statements in structured data.', state: none ? 'na' : bad(rule(['question-hidden', 'evidence-mismatch', 'off-label', 'text-not-visible']).length), detail: none ? NA : `${rule(['question-hidden', 'evidence-mismatch', 'off-label', 'text-not-visible']).length} mismatch finding(s).` },
    { key: 'Cross-page drug identity', desc: 'The same Drug @id on product, PI and HCP pages.', state: !drugPages.length ? 'na' : drugIds.size === 1 ? 'pass' : drugIds.size > 1 ? 'fail' : 'warn', detail: !drugPages.length ? 'Not applicable: no medicine pages in scope.' : drugIds.size ? `${drugIds.size} distinct Drug @id(s).` : `${drugPages.length} medicine page(s), but no Drug entity with an @id in the markup.` },
    { key: 'Semantic structure', desc: 'One visible H1 per page.', state: oneH1.length === n ? 'pass' : 'warn', detail: `${oneH1.length} of ${n} page(s) have exactly one visible H1.` },
  ];
}
