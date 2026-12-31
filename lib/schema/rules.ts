// Rule categories (Must-have, Should-have, Optional, Conditional, Restricted, Not allowed) per site type.
// Every list, weight and mapping lives in config/rules.json (from docs/rule-categories.md); this file only
// applies it. Pure: no DB. Used by coverage findings, schema health and the generator.
import RULES from '@/config/rules.json';
import { isA } from './vocab';
import { extractScript, isRef, nodesOf, typesOf, type JsonObj } from './jsonld';
import { isPageType, PAGE_NODE_TYPES } from './repository.config';
import { nrm, tokensIn, toks } from './text';
import type { Evidence, PageContext } from './types';

export type Category = 'must' | 'should' | 'optional' | 'conditional' | 'restricted' | 'notAllowed';
export type Tier = 'must' | 'should' | 'optional';
export type SiteType = keyof typeof RULES.siteTypes;
export const SITE_TYPES_LIST = Object.keys(RULES.siteTypes) as SiteType[];
export const SITE_TYPE_LABEL = Object.fromEntries(SITE_TYPES_LIST.map((k) => [k, RULES.siteTypes[k].label])) as Record<SiteType, string>;
export const CATEGORY_LABEL = Object.fromEntries(Object.entries(RULES.categories).map(([k, v]) => [k, v.label])) as Record<Category, string>;
export const TIER_WEIGHTS: Record<Tier, number> = RULES.scoring.weights;
export const isSiteType = (s: unknown): s is SiteType => typeof s === 'string' && s in RULES.siteTypes;

export type RuleItem = {
  id: string; category: Category; note: string; source?: string;
  type?: string; prop?: string; value?: string; anyOf?: string[]; linksTo?: string; alsoAccept?: string[];
  pageNode?: boolean; scope?: 'site'; pages?: keyof typeof RULES.pageGroups; when?: (keyof typeof RULES.conditions)[];
  tier?: Tier; rule?: string; structural?: boolean; needsContent?: boolean;
};

/** Items that apply to a site type: the common base, the Drug properties, then the site type's own table. */
export function itemsFor(siteType: SiteType): RuleItem[] {
  const drug = (RULES.drugProduct.items as RuleItem[]).map((i) => ({ ...i, pages: i.pages ?? (RULES.drugProduct.pages as RuleItem['pages']) }));
  // Medical values the live code already holds for MLR approval stay Restricted (stricter, never looser).
  const held = new Set(RULES.mlrReview.props);
  return [...(RULES.base as RuleItem[]), ...drug, ...(RULES.siteTypes[siteType].items as RuleItem[])].map((i) =>
    i.prop && held.has(`${i.type}.${i.prop}`) && i.category !== 'notAllowed' && i.category !== 'restricted'
      ? { ...i, category: 'restricted' as const, tier: i.category === 'should' ? 'should' : i.category === 'optional' ? 'optional' : 'must' } : i);
}

// ---------------------------------------------------------------- evidence

/** Older crawls stored label sections under these keys; they feed the config's Restricted properties. */
const ALIAS: Record<string, string[]> = {
  'Drug.description': ['Drug.description', 'ApprovedIndication.name', 'MedicalTherapy.indication'],
  'MedicalTherapy.contraindication': ['MedicalTherapy.contraindication', 'MedicalContraindication.name'],
  'Drug.doseSchedule': ['Drug.doseSchedule', 'DoseSchedule.doseValue'],
  'Drug.availableStrength': ['Drug.availableStrength', 'DrugStrength.strengthValue'],
  'Drug.prescribingInfo': ['Drug.prescribingInfo', 'DigitalDocument.url'],
};
/** Page evidence for Type.prop (page-node items look under every page type). */
export function evidenceOf(ctx: PageContext, type: string, prop: string, pageNode = false): Evidence | undefined {
  const types = pageNode ? ['MedicalWebPage', ...PAGE_NODE_TYPES.filter((t) => t !== 'MedicalWebPage')] : [type];
  for (const t of types) for (const k of ALIAS[`${t}.${prop}`] ?? [`${t}.${prop}`]) {
    const e = ctx.evidence[k];
    if (e?.value && (e.source === 'detected' || e.source === 'approved' || e.source === 'profile')) return e;
  }
  return undefined;
}
/** The page shows content for this type (any detected value, a visible FAQ, a breadcrumb trail, …). */
function hasContent(ctx: PageContext, type: string): boolean {
  if (type === 'FAQPage') return ctx.faq.length > 0;
  if (type === 'BreadcrumbList') return ctx.crumbs.length >= 2;
  return Object.entries(ctx.evidence).some(([k, e]) => k.startsWith(`${type}.`) && (e.source === 'detected' || e.source === 'approved'));
}

// ---------------------------------------------------------------- site type detection

export type SitePageSignal = { url: string; pageType: string; audience: string; title?: string; text?: string; markup?: string };

/** Deterministic site type from the audit's pages. The analyst can override it on New audit. */
export function detectSiteType(pages: SitePageSignal[], origin: string): { siteType: SiteType; reason: string } {
  const host = (() => { try { return new URL(origin).hostname.toLowerCase(); } catch { return ''; } })();
  const n = Math.max(pages.length, 1);
  const share = (f: (p: SitePageSignal) => boolean) => pages.filter(f).length / n;
  const markup = pages.map((p) => p.markup ?? '').join('\n');
  const hasType = (t: string) => new RegExp(`"@type"\\s*:\\s*(?:\\[[^\\]]*)?"(?:https?://schema\\.org/)?${t}"`).test(markup);
  const text = pages.map((p) => `${p.title ?? ''} ${(p.text ?? '').slice(0, 4000)}`).join('\n');
  const product = (p: SitePageSignal) => ['Branded medicine', 'Prescribing information', 'Safety information', 'HCP resource', 'Savings / access'].includes(p.pageType);
  const r = (siteType: SiteType, reason: string) => ({ siteType, reason });

  if (['Hospital', 'MedicalClinic', 'Pharmacy', 'DiagnosticLab', 'IndividualPhysician', 'Physician'].some(hasType)) return r('PROV', 'The current schema describes a hospital, clinic, pharmacy, lab or doctor.');
  if (/\b(clinical ?trials?|studies)\b/.test(host.replace(/[.-]/g, ' ')) || share((p) => p.pageType === 'Clinical study') >= 0.5) return r('MED-TRIALS', 'Most pages are clinical trial pages, or the domain is a trials site.');
  if (/medinfo|medicalinformation|medical-information|medicalinfo/.test(host) || /\bmedical information (?:request|letter|response)s?\b/i.test(text) && share((p) => p.audience === 'Clinician') >= 0.5) return r('MED-INFO', 'Medical information portal (domain or page wording).');
  if (hasType('MedicalDevice') || /\b510\(k\)|\bCE[- ]mark(?:ed)?\b|\bUDI\b/i.test(text)) return r('CONS-DEVICE', 'The site describes a medical device (510(k), CE mark, UDI or MedicalDevice schema).');
  if (/\bDrug Facts\b/.test(text) || /"prescriptionStatus"\s*:\s*"(?:https?:\/\/schema\.org\/)?OTC"/.test(markup)) return r('CONS-OTC', 'The site shows a Drug Facts label or marks the medicine as OTC.');
  if (pages.some(product)) {
    const prod = pages.filter(product);
    const hcp = prod.filter((p) => p.audience === 'Clinician').length / prod.length;
    return hcp > 0.5 ? r('BRAND-HCP', 'Product pages are mostly for healthcare professionals.') : r('BRAND-DTC', 'Product pages for a prescription medicine, written for patients.');
  }
  if (share((p) => p.pageType === 'Disease education') >= 0.3) return r('PAT-AWARE', 'Disease education pages with no branded medicine.');
  return r('CORP-GLOBAL', 'Company pages (homepage, about) with no product pages.');
}

// ---------------------------------------------------------------- conditions

export type RuleEnv = {
  siteType: SiteType;
  /** Site-wide items (WebSite, Organization, …) are judged on this page (the homepage, or a single-page audit). */
  siteScope: boolean;
  market?: string;
};
const pathOf = (u: string) => { try { return new URL(u).pathname.replace(/\/$/, ''); } catch { return ''; } };

export function conditionMet(c: keyof typeof RULES.conditions, item: RuleItem, ctx: PageContext, env: RuleEnv): boolean {
  switch (c) {
    case 'belowHome': return pathOf(ctx.url) !== '' && ctx.crumbs.length >= 2; // only a visible trail can be marked up
    case 'productMentioned': return !!(ctx.evidence['Drug.name'] || ctx.profile.brand);
    case 'medicalContent': return RULES.pageGroups.medical.includes(ctx.pageType);
    case 'providerSite': return env.siteType === 'PROV';
    case 'sellsProducts': return env.siteType === 'CONS-OTC';
    case 'strengthsListed': return !!evidenceOf(ctx, 'Drug', 'availableStrength');
    case 'hcpPage': return ctx.audience === 'Clinician';
    case 'shown': return item.type ? (item.prop ? !!evidenceOf(ctx, item.type, item.prop, item.pageNode) : hasContent(ctx, item.type)) : false;
    case 'trialShown': return !!(ctx.evidence['MedicalTrial.identifier'] || ctx.evidence['MedicalTrial.name']);
    case 'drugShown': return !!ctx.evidence['Drug.name'];
    case 'fullSafetyInfo': return !!(ctx.evidence['Drug.warning'] && (ctx.evidence['MedicalContraindication.name'] || ctx.evidence['MedicalTherapy.contraindication']));
    case 'usMarket': return /^(us|usa|united states)$/i.test(env.market ?? 'United States');
    case 'investigational': return ctx.pageType === 'Clinical study' || /\binvestigational\b/i.test(ctx.text.slice(0, 20_000));
    case 'legalPage': return /\/(careers?|jobs|legal|privacy|terms|cookies?)(\/|$|-)/.test(pathOf(ctx.url));
    default: return false;
  }
}
const allMet = (item: RuleItem, ctx: PageContext, env: RuleEnv) => (item.when ?? []).every((c) => conditionMet(c, item, ctx, env));
function applies(item: RuleItem, ctx: PageContext, env: RuleEnv): boolean {
  if (item.scope === 'site' && !env.siteScope) return false;
  if (item.pages && !(RULES.pageGroups[item.pages] as string[]).includes(ctx.pageType)) return false;
  return true;
}

// ---------------------------------------------------------------- the current schema

type Graph = { nodes: JsonObj[]; ids: Record<string, JsonObj>; broken: boolean; raw: string };
export function graphOf(markup: string): Graph {
  let o: unknown = null, broken = false;
  if (markup?.trim()) { try { o = JSON.parse(extractScript(markup).body); } catch { broken = true; } }
  const nodes = o ? nodesOf(o).map((x) => x.n) : [];
  const ids: Record<string, JsonObj> = {};
  for (const n of nodes) if (typeof n['@id'] === 'string' && Object.keys(n).length > 1 && !ids[n['@id'] as string]) ids[n['@id'] as string] = n;
  return { nodes, ids, broken, raw: markup ?? '' };
}
const isPageNode = (n: JsonObj) => typesOf(n).some((t) => isPageType(t) || isA(t, 'WebPage'));
/** Nodes the item is about. Page-node items match the page node (a MedicalWebPage item only a MedicalWebPage). */
function nodesFor(item: RuleItem, g: Graph, exact = false): JsonObj[] {
  if (!item.type) return [];
  if (item.pageNode) return g.nodes.filter((n) => isPageNode(n) && Object.keys(n).some((k) => !k.startsWith('@')) && (item.type === 'WebPage' || typesOf(n).some((t) => isA(t, item.type!))));
  const want = [item.type, ...(item.anyOf ?? [])];
  // A PostalAddress is a ContactPoint in Schema.org, but it is not a contact line.
  const ok = (t: string, w: string) => (exact ? t === w : isA(t, w) && !(w === 'ContactPoint' && t === 'PostalAddress'));
  return g.nodes.filter((n) => typesOf(n).some((t) => want.some((w) => ok(t, w))) && !isRef(n));
}
const valuesOf = (x: unknown, ids: Record<string, JsonObj>): string[] => {
  if (x == null) return [];
  if (Array.isArray(x)) return x.flatMap((y) => valuesOf(y, ids));
  if (typeof x === 'object') {
    const o = x as JsonObj;
    if (isRef(o)) return ids[o['@id'] as string] ? valuesOf(ids[o['@id'] as string].name ?? o['@id'], ids) : [String(o['@id'])];
    return valuesOf(o.name ?? o.audienceType ?? o.text ?? o.strengthValue ?? o.url ?? o['@id'], ids);
  }
  return [String(x)];
};

// ---------------------------------------------------------------- evaluation

export type RowState = 'correct' | 'wrong' | 'missing' | 'blocked' | 'needsApproval';
export type RuleRow = {
  id: string; item: RuleItem;
  /** Category as configured, and the tier the row counts in (null: not scored). */
  category: Category; tier: Tier | null;
  state: RowState;
  label: string;          // "Drug.name", "MedicalWebPage", "mainEntity"
  found: string;          // what the current schema has
  expected: string;       // what the page shows (or why the item is expected)
  source?: string;        // selector of the page evidence
  why?: string;           // why wrong / blocked
  approved?: boolean;     // Restricted: MLR approval recorded
};

const labelOf = (i: RuleItem) => (i.prop ? `${i.pageNode && i.type === 'WebPage' ? 'Page' : i.type}.${i.prop}` : i.type ?? i.rule ?? i.id);
const DATE = /^\d{4}-\d{2}-\d{2}/;

/** Is the value visible on the page? (Dates: the same day in any common written form.) */
function visible(v: string, ctx: PageContext): boolean {
  if (DATE.test(v)) {
    const [y, m, d] = v.slice(0, 10).split('-').map(Number);
    const month = new Date(Date.UTC(y, m - 1, d)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
    return [`${month} ${d}, ${y}`, `${month} ${d} ${y}`, `${m}/${d}/${y}`, `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}/${y}`, v.slice(0, 10)]
      .some((s) => nrm(ctx.text).includes(nrm(s)));
  }
  return tokensIn(v.replace(/^https?:\/\/schema\.org\//, ''), `${ctx.title} ${ctx.h1} ${ctx.text}`);
}

/**
 * Evaluate every item that applies to this page against its current schema.
 * Not-met Conditional items and Not allowed items that are absent produce no row (they are never expected).
 */
export function evaluate(ctx: PageContext, markup: string, env: RuleEnv): RuleRow[] {
  const g = graphOf(markup);
  const rows: RuleRow[] = [];
  const typeMissing = new Set<string>();
  for (const item of itemsFor(env.siteType)) {
    if (!applies(item, ctx, env)) continue;
    if (!item.type && item.category !== 'notAllowed') continue;
    const label = labelOf(item);
    const base = { id: item.id, item, category: item.category, label };

    // Not allowed: never expected; present → blocked.
    if (item.category === 'notAllowed') {
      if (!allMet(item, ctx, env) || (!item.type && !item.value)) continue; // rule-only items are checked by the validator
      const hits = nodesFor(item, g, true).filter((n) => {
        if (!item.prop) return item.value ? valuesOf(n.audienceType ?? n.name, g.ids).includes(item.value) : true;
        const v = n[item.prop];
        if (v == null) return false;
        if (item.value) return valuesOf(v, g.ids).some((x) => x.replace(/^https?:\/\/schema\.org\//, '') === item.value);
        if (item.linksTo) return ([] as unknown[]).concat(v).some((x) => { const t = isRef(x) ? g.ids[(x as JsonObj)['@id'] as string] : x; return typesOf(t).some((ty) => isA(ty, item.linksTo!)); });
        return true;
      });
      const valueHit = !item.type && item.value && new RegExp(`\\b${item.value}\\b`).test(g.raw);
      if (hits.length || valueHit) rows.push({ ...base, tier: null, state: 'blocked', found: item.prop ? `${item.type}.${item.prop}` : item.type ?? '', expected: 'Not allowed', why: item.note });
      continue;
    }

    // Restricted: excluded from the score until MLR approval is recorded; present without approval → blocked.
    if (item.category === 'restricted') {
      const present = item.prop ? nodesFor(item, g).filter((n) => n[item.prop!] != null) : nodesFor(item, g);
      const ev = item.prop ? evidenceOf(ctx, item.type!, item.prop, item.pageNode) : undefined;
      const approved = item.prop ? ev?.source === 'approved'
        : Object.entries(ctx.evidence).some(([k, e]) => k.startsWith(`${item.type}.`) && e.source === 'approved');
      const found = item.prop ? present.flatMap((n) => valuesOf(n[item.prop!], g.ids)).join(', ') : present.length ? item.type! : '';
      if (approved) {
        const ok = !!found && (!ev || tokensIn(ev.value, found) || tokensIn(found, ev.value));
        rows.push({ ...base, tier: item.tier ?? 'optional', state: !found ? 'missing' : ok ? 'correct' : 'wrong', found, expected: ev?.value ?? 'MLR-approved value', source: ev?.selector, approved: true, why: found && !ok ? 'Does not match the MLR-approved text.' : undefined });
      } else if (found) {
        rows.push({ ...base, tier: null, state: 'blocked', found, expected: ev?.value ?? '', source: ev?.selector, why: 'Restricted value with no recorded MLR approval.' });
      } else if (ev && ev.source === 'detected' && item.prop) {
        rows.push({ ...base, tier: null, state: 'needsApproval', found: '', expected: ev.value, source: ev.selector, why: ev.section ? `From the section “${ev.section}”.` : undefined });
      }
      continue;
    }

    // Conditional: only when every condition is met, then counted as a Must-have.
    if (item.category === 'conditional' && !allMet(item, ctx, env)) continue;
    const tier: Tier = item.category === 'should' ? 'should' : item.category === 'optional' ? 'optional' : 'must';
    const isMust = tier === 'must';

    if (!item.prop) {
      if (item.needsContent && !hasContent(ctx, item.type!)) continue;
      const ns = nodesFor(item, g);
      if (!ns.length) typeMissing.add(item.type!);
      const reason = item.note;
      rows.push({ ...base, tier, state: ns.length ? 'correct' : 'missing', found: ns.length ? [...new Set(ns.flatMap(typesOf))].join(', ') : '', expected: reason });
      continue;
    }

    // Property items.
    const owners = nodesFor(item, g);
    const props = [item.prop, ...(item.alsoAccept ?? [])];
    const holders = owners.filter((n) => props.some((p) => (p === '@id' ? typeof n['@id'] === 'string' : n[p] != null && n[p] !== '')));
    const ev = evidenceOf(ctx, item.type!, item.prop, item.pageNode);
    const present = holders.length > 0;
    // Should-have and Optional content properties are expected only when the page shows the value (or the schema has one).
    if (!isMust && !item.structural && !ev && !present) continue;
    if (!isMust && item.structural && !present && !ev) {
      // Structural links (brand, subjectOf, sameAs, …) need a target; expected only where the owner exists.
      if (!owners.length) continue;
    }
    const found = present ? (item.prop === '@id' ? String(holders[0]['@id']) : [...new Set(holders.flatMap((n) => props.flatMap((p) => valuesOf(n[p], g.ids))))].join(', ')) : '';
    let state: RowState = present ? 'correct' : 'missing';
    let why: string | undefined;
    if (present && item.prop === 'mainEntity') {
      // The main topic must point at an entity that exists (in this graph or elsewhere on the site).
      const refs = holders.flatMap((n) => props.flatMap((p) => ([] as unknown[]).concat(n[p] ?? [])));
      const dangling = refs.filter((r) => isRef(r) && !g.ids[(r as JsonObj)['@id'] as string] && !(ctx.siteIds ?? []).includes((r as JsonObj)['@id'] as string));
      if (dangling.length === refs.length) { state = 'wrong'; why = 'Points to an @id that is not defined on the site.'; }
    } else if (present && !item.structural && !/^https?:\/\//.test(found)) {
      // Links and images are checked for presence; text values must match what the page shows.
      if (ev) { if (!toks(ev.value).every((w) => new Set(toks(found)).has(w)) && !tokensIn(found, ev.value)) { state = 'wrong'; why = 'Does not match what the page shows.'; } }
      else if (!visible(found.split(', ')[0], ctx)) { state = 'wrong'; why = 'Not visible on the page.'; }
    }
    const expected = ev?.value ?? (item.structural || /^https?:\/\//.test(found) ? item.note : present && state === 'correct' ? 'Visible on the page' : 'Not shown on the page');
    rows.push({ ...base, tier, state, found, expected, source: ev?.selector, why });
  }
  // A missing entity is one gap: its properties are not also counted as missing.
  const kept = rows.filter((r) => !(r.item.prop && r.state === 'missing' && typeMissing.has(r.item.type!)));
  // The same type or property listed twice (common base and site type): keep the strictest category.
  const best = new Map<string, RuleRow>();
  for (const r of kept) {
    const k = `${r.label}|${r.state === 'blocked' ? 'x' : ''}`;
    const cur = best.get(k);
    if (!cur || RANK[r.category] > RANK[cur.category]) best.set(k, r);
  }
  const out = [...best.values()];
  // When the page must be a MedicalWebPage, that row replaces the generic "one page type" row.
  return out.some((r) => r.item.pageNode && !r.item.prop && r.item.type === 'MedicalWebPage') ? out.filter((r) => r.item.id !== 'base.page') : out;
}
const RANK: Record<Category, number> = { notAllowed: 6, must: 5, conditional: 4, restricted: 3, should: 2, optional: 1 };

/** Severity for a row from the config's category mapping (Blocked is the gate). */
export type Level = 'blocked' | 'high' | 'medium' | 'low';
export const levelOf = (r: Pick<RuleRow, 'category' | 'state'>): Level =>
  r.state === 'blocked' || r.state === 'needsApproval' ? 'blocked' : (RULES.severity.category[r.category] as Level);
export const BLOCK_RULES = new Set(RULES.severity.blockRules);
export const WARN_RULES = new Set(RULES.severity.warnRules);
