// Schema-type coverage for one page: which recommended types are missing, present or need correction,
// why each is recommended (page evidence) and what the current schema currently has. Drives the "Missing types"
// UI, the page-level findings (no schema / missing type) and schema opportunities. Pure: no DB.
import { recommend } from './generator';
import { APPROVAL_TYPES, RX_PAGE_TYPES, isGated, isPageType } from './repository.config';
import { nodesOf, topNodes, typesOf, type JsonObj } from './jsonld';
import type { PageContext, Severity } from './types';
import { M } from './messages';
import { drugId, orgId, pageId, siteId } from './ids';
import RULES from '@/config/rules.json';
import { CATEGORY_LABEL, detectSiteType, evaluate, isSiteType, levelOf, SITE_TYPE_LABEL, type Category, type Level, type RuleEnv, type RuleRow, type SiteType } from './rules';

export type TypeStateLabel = 'Missing · recommended' | 'Missing · needs MLR approval' | 'Present · needs correction' | 'Present · valid' | 'Present · not recommended';
export type TypeState = { type: string; role: 'primary' | 'supporting' | 'present'; state: TypeStateLabel; why: string; current: string };
export type CoverageFinding = { key: string; rule: string; severity: Severity; layer: 'relevance' | 'relationships' | 'pharma'; message: string; path: string; why: string; fixLabel: string; category?: Category; reason?: string; state?: 'open' | 'mlr_pending' };

const parse = (s: string): unknown => { try { return s?.trim() ? JSON.parse(s) : null; } catch { return null; } };
const q = (s: string, n = 90) => `“${s.length > n ? `${s.slice(0, n - 1)}…` : s}”`;
const where = (sel?: string) => (sel === 'title' ? 'The page title' : sel === 'h1' || sel?.endsWith('h1') ? 'The H1' : 'Visible text');

/** Live types on the page (all blocks combined). */
export function presentTypes(markup: string): Set<string> {
  return new Set(nodesOf(parse(markup)).flatMap(({ n }) => typesOf(n)));
}

function whyFor(t: string, ctx: PageContext): string {
  const e = (k: string) => ctx.evidence[k];
  const brand = e('Drug.name')?.value ?? ctx.profile.brand;
  switch (t) {
    case 'Drug': {
      const inn = e('Drug.nonProprietaryName')?.value;
      const inH1 = brand && ctx.h1.toLowerCase().includes(brand.toLowerCase());
      const inTitle = brand && ctx.title.toLowerCase().includes(brand.toLowerCase());
      const both = (t: string) => !!inn && t.toLowerCase().includes(inn.toLowerCase());
      if (inTitle && both(ctx.title)) return `The page title names ${brand} (${inn}): a specific marketed medicine is the main subject.`;
      if (inH1) return `H1 ${q(ctx.h1)} names ${brand}${inn ? ` (INN ${inn} from the page)` : ''}: a specific marketed medicine is the main subject.`;
      if (inTitle) return `The page title names ${brand}${inn ? ` (${inn})` : ''}: a specific marketed medicine is the main subject.`;
      return brand ? `The page is about the medicine ${brand}${inn ? ` (${inn})` : ''}.` : `Recommended for ${ctx.pageType} pages.`;
    }
    case 'MedicalCondition': { const c = e('MedicalCondition.name'); return c ? `${where(c.selector)} names the condition ${q(c.value)}.` : 'The page describes a condition.'; }
    case 'MedicalWebPage': return `${ctx.pageType} page for ${ctx.audience === 'Clinician' ? 'healthcare professionals' : ctx.audience === 'Patient' ? 'patients' : 'a general audience'}: the page node should signal medical content and its audience.`;
    case 'Organization': { const o = e('Organization.name'); return o ? `${where(o.selector)} names the publisher ${q(o.value)}; declare it once and link it by @id.` : 'Every site should declare its publisher once, linked by @id.'; }
    case 'WebSite': return 'Homepage: declare the website once and link it to the Organization.';
    case 'BreadcrumbList': return `A breadcrumb trail is visible: ${q(ctx.crumbs.map((c) => c.name).join(' › '))}.`;
    case 'FAQPage': return `${ctx.faq.length} question-and-answer pair(s) are visible on the page.`;
    case 'MedicalTrial': { const i = e('MedicalTrial.identifier'); return i ? `The page shows the trial identifier ${i.value}.` : 'The page reports a clinical trial.'; }
    case 'VideoObject': return 'An embedded video player is on the page.';
    case 'Person': { const p = e('Person.name') ?? e('MedicalWebPage.reviewedBy'); return p ? `A named reviewer or author is visible: ${q(p.value)}.` : 'A named person is visible.'; }
    case 'MedicalTherapy': {
      const k = ['MedicalTherapy.seriousAdverseOutcome', 'MedicalTherapy.indication', 'MedicalTherapy.contraindication'].find((x) => ctx.evidence[x]);
      const ev = k ? ctx.evidence[k] : undefined;
      return ev ? `The section ${q(ev.section ?? 'label section', 60)} is visible (${q(ev.value, 70)}). Library C2: a MedicalTherapy node carries indication and risks together with the Drug (fair balance, R2).`
        : `Library C2: ${ctx.pageType} pages carry indication and risks on a MedicalTherapy node linked to the Drug.`;
    }
    case 'DigitalDocument': { const d = e('DigitalDocument.name'); return d ? `The page links to ${q(d.value)} (${e('DigitalDocument.url')?.value ?? ''}). Library H7: label documents are DigitalDocument about the Drug.` : 'Library H7: link the PI / Medication Guide as a DigitalDocument.'; }
    case 'ContactPoint': { const c = e('ContactPoint.telephone'); return c ? `An adverse event reporting line is visible: ${q(c.value)}. Library R9: add it to the Organization as a ContactPoint.` : 'Library R9: every product site shows how to report adverse events.'; }
    case 'Service': { const sv = e('Service.name'); return sv ? `${where(sv.selector)} names the programme ${q(sv.value)}. Library Part 21: savings / support programmes are a Service (never Offer on Rx pages).` : 'Library Part 21: savings / support programmes are a Service.'; }
    case 'DrugStrength': { const s = e('DrugStrength.strengthValue'); return s ? `Strengths are stated: ${q(s.value)}.` : 'Strengths are stated on the page.'; }
    default: {
      const k = Object.keys(ctx.evidence).find((x) => x.startsWith(`${t}.`));
      return k ? `${where(ctx.evidence[k].selector)} shows ${q(ctx.evidence[k].value, 60)}${APPROVAL_TYPES.has(t) ? ' (approval required before output)' : ''}.` : `Recommended for ${ctx.pageType} pages.`;
    }
  }
}

/**
 * State of every recommended type, plus types present in the schema that are not recommended.
 * `issuesByType`: open validator findings per type (optional) to flag "needs correction".
 */
export function typeStates(ctx: PageContext, markup: string, issuesByType: Record<string, string[]> = {}): TypeState[] {
  const rec = recommend(ctx);
  const o = parse(markup);
  const nodes = nodesOf(o).map(({ n }) => n);
  const present = new Set(nodes.flatMap(typesOf));
  const tops = topNodes(o);
  const pageNode = tops.find((n) => typesOf(n).some(isPageType));
  const approvedFor = (t: string) => Object.entries(ctx.evidence).some(([k, e]) => k.startsWith(`${t}.`) && e.source === 'approved');
  const withoutId = (t: string) => nodes.filter((n) => typesOf(n).includes(t) && Object.keys(n).length > 2 && !n['@id']).length;
  const out: TypeState[] = [];
  const seen = new Set<string>();
  const roles = [...rec.primary.map((t) => [t, 'primary'] as const), ...rec.supporting.map((t) => [t, 'supporting'] as const)];
  for (const [t0, role] of roles) {
    // Never recommend a less specific page type than the current schema already uses.
    const t = t0 === 'WebPage' && present.has('MedicalWebPage') ? 'MedicalWebPage' : t0;
    if (seen.has(t)) continue; seen.add(t);
    const why = whyFor(t, ctx);
    if (present.has(t)) {
      const probs: string[] = [...(issuesByType[t] ?? [])];
      if (isPageType(t) && pageNode && (present.has('Drug') || present.has('Substance') || present.has('MedicalCondition')) && !pageNode.mainEntity && !pageNode.about)
        probs.push('the page node is not linked to the main entity (no mainEntity / about)');
      if (withoutId(t)) probs.push(`${withoutId(t)} node(s) without @id`);
      out.push({ type: t, role, why, state: probs.length ? 'Present · needs correction' : 'Present · valid', current: probs.length ? `${t} is present, but ${probs.slice(0, 2).map((x) => x[0].toLowerCase() + x.slice(1)).join("; ")}.` : `${t} is present.` });
      continue;
    }
    if (isPageType(t)) {
      const other = [...present].find(isPageType);
      if (other) { out.push({ type: t, role, why, state: 'Present · needs correction', current: `${other} is used; ${/^[aeiou]/i.test(ctx.pageType) ? 'an' : 'a'} ${ctx.pageType.toLowerCase()} page should be ${t}.` }); continue; }
    }
    if (t === 'Drug' && present.has('Substance')) { out.push({ type: t, role, why, state: 'Present · needs correction', current: 'Substance is used; a marketed medicine should be Drug.' }); continue; }
    if ((APPROVAL_TYPES.has(t) || t === 'MedicalTherapy') && !approvedFor(t)) {
      // Visible label content (ISI, indication, contraindications) with no approved value yet: show the gap, never fill it.
      const gatedEv = Object.entries(ctx.evidence).some(([k, e]) => k.startsWith(`${t}.`) && e.source === 'detected');
      if (gatedEv || (role === 'primary' && t === 'MedicalTherapy'))
        out.push({ type: t, role, why, state: 'Missing · needs MLR approval', current: `Not in the current schema. Values stay empty until MLR approves the source text.` });
      continue;
    }
    out.push({ type: t, role, why, state: 'Missing · recommended', current: markup.trim() ? 'Not in the current schema.' : 'No structured data on this page.' });
  }
  const rxPage = RX_PAGE_TYPES.has(ctx.pageType);
  for (const t of present) {
    if (seen.has(t) || !nodes.some((n) => typesOf(n)[0] === t && Object.keys(n).some((k) => !k.startsWith('@')))) continue;
    if ((t === 'Product' || t === 'Offer') && rxPage) out.push({ type: t, role: 'present', why: 'Prescription medicines are not retail products.', state: 'Present · not recommended', current: `${t} schema on a prescription-medicine page.` });
    else if (t === 'Substance' && seen.has('Drug')) continue;
    else out.push({ type: t, role: 'present', why: '', state: 'Present · valid', current: `${t} is present (not in the recommended set for ${ctx.pageType} pages).` });
  }
  return out;
}

/** Site type for a page: the context's (analyst choice or audit detection), else detected from this page alone. */
export function siteTypeOf(ctx: PageContext, markup: string): SiteType {
  if (isSiteType(ctx.siteType)) return ctx.siteType;
  return detectSiteType([{ url: ctx.url, pageType: ctx.pageType, audience: ctx.audience, title: ctx.title, text: ctx.text, markup }], ctx.origin).siteType;
}
export const envFor = (ctx: PageContext, markup: string, siteScope = true): RuleEnv => ({ siteType: siteTypeOf(ctx, markup), siteScope, market: ctx.market });

/** Rule-row level → finding severity (same names; Note is never raised by a rule row). */
const SEV: Record<Level, Severity> = { blocked: 'blocked', high: 'high', medium: 'medium', low: 'low' };
const LEVEL_LABEL: Record<Level, string> = { blocked: 'Blocked', high: 'High', medium: 'Medium', low: 'Low' };
/** Not allowed items the validator already reports with its own rule (counted once). */
const VALIDATOR_COVERED = new Set(['drug.na.review', 'drug.na.aggregateRating', 'dtc.na.review', 'dtc.na.rating', 'hcp.na.review', 'hcp.na.rating', 'corp.na.review', 'corp.na.rating', 'aware.na.drug', 'drug.na.pregnancyCategory']);

/** One-line reason naming the category (and where it applies) or the rule ID. */
export function reasonFor(r: RuleRow, env: RuleEnv): string {
  const i = r.item;
  const scope = i.id.startsWith('base.') ? 'on every page' : i.id.startsWith('drug') ? 'on product pages' : `on a ${SITE_TYPE_LABEL[env.siteType].toLowerCase()}`;
  const cond = i.category === 'conditional' && i.when?.length ? `, and its condition is met (${i.when.map((c) => RULES.conditions[c].replace(/\.$/, '').replace(/^The /, 'the ')).join('; ')})` : '';
  const rule = i.rule ?? (i.source ? `rule categories, ${env.siteType}, ${i.source}` : `rule categories, ${env.siteType}`);
  const label = r.state === 'needsApproval' || r.state === 'blocked' && i.category === 'restricted' ? 'Blocked (needs MLR approval)' : LEVEL_LABEL[levelOf(r)];
  return `${label} – ${r.label} is ${/^[aeiou]/i.test(CATEGORY_LABEL[i.category]) ? 'an' : 'a'} ${CATEGORY_LABEL[i.category]} item ${scope}${cond} (${rule}).`;
}

/** Findings from the rule categories: missing items, Restricted values awaiting MLR, Not allowed items present. */
export function ruleFindings(ctx: PageContext, markup: string, env: RuleEnv, rows = evaluate(ctx, markup, env)): CoverageFinding[] {
  const out: CoverageFinding[] = [];
  const pageNode = rows.find((r) => r.item.pageNode && !r.item.prop && r.state === 'correct')?.found.split(', ')[0] ?? 'page';
  for (const r of rows) {
    const i = r.item, cat = CATEGORY_LABEL[i.category], reason = reasonFor(r, env);
    const sev = SEV[levelOf(r)];
    const owner = i.pageNode && i.type === 'WebPage' ? pageNode : i.type ?? '';
    const base = { severity: sev, category: i.category, reason, path: r.label };
    if (r.state === 'missing') {
      const m = !i.prop ? M.ruleMissingType(i.type!, cat, i.note, ctx.pageType)
        : i.prop === 'mainEntity' ? M.mainEntityMissing(owner, rows.find((x) => x.item.type === 'Drug' && !x.item.prop && x.state === 'correct') ? drugId(ctx.productUrl ?? ctx.url) : undefined)
        : M.ruleMissingProp(owner, i.prop === '@id' ? TERM_ID : i.prop, cat, i.prop === '@id' ? `Add @id: ${suggestedId(owner, ctx)}.` : i.note, r.expected && r.expected !== 'Not shown on the page' && !i.structural ? r.expected : undefined);
      out.push({ ...base, key: `rule-missing:${i.id}`, rule: 'rule-missing', layer: i.prop ? 'relationships' : 'relevance', message: m.message, why: m.why ?? '', fixLabel: `Add ${i.prop ?? i.type} in the Schema Generator` });
    } else if (r.state === 'needsApproval') {
      const m = M.needsApproval(r.label, r.expected, (ctx.evidence[`${i.type}.${i.prop}`]?.section) ?? r.why?.replace(/^From the section “|”\.$/g, ''));
      out.push({ ...base, key: `rule-mlr:${i.id}`, rule: 'rule-mlr', layer: 'pharma', message: m.message, why: m.why ?? '', fixLabel: 'Record MLR approval', state: 'mlr_pending' });
    } else if (r.state === 'blocked' && i.category === 'restricted') {
      // The validator reports gated properties and approval-only types itself; the rest (e.g. Drug.description) here.
      if (!i.prop || isGated(i.type!, i.prop)) continue;
      const m = M.restrictedUnapproved(r.label);
      out.push({ ...base, key: `rule-restricted:${i.id}`, rule: 'rule-restricted', layer: 'pharma', message: m.message, why: m.why ?? '', fixLabel: 'Record MLR approval or remove the value' });
    } else if (r.state === 'blocked' && i.category === 'notAllowed') {
      if (VALIDATOR_COVERED.has(i.id)) continue;
      const m = M.notAllowedPresent(r.label, i.note);
      out.push({ ...base, key: `rule-not-allowed:${i.id}`, rule: 'rule-not-allowed', layer: 'pharma', message: m.message, why: m.why ?? '', fixLabel: `Remove ${i.prop ?? i.type}` });
    }
  }
  return out;
}
const TERM_ID = '@id (permanent ID)';
const suggestedId = (owner: string, ctx: PageContext) => (owner === 'Organization' ? orgId(ctx.origin) : owner === 'WebSite' ? siteId(ctx.origin) : owner === 'Drug' ? drugId(ctx.productUrl ?? ctx.url) : pageId(ctx.url));

/**
 * Page-level findings that the schema validator cannot produce on its own: a page with no structured data,
 * and the rule-category findings (config/rules.json) for the page's site type.
 * `siteScope`: false on pages where site-wide items (Organization, WebSite) are judged on the homepage instead.
 */
export function coverageFindings(ctx: PageContext, markup: string, opts: { siteScope?: boolean } = {}): CoverageFinding[] {
  const out: CoverageFinding[] = [];
  if (!markup.trim()) { const m = M.noSchema(ctx.pageType); out.push({
    key: 'no-markup:', rule: 'no-markup', severity: 'high', layer: 'relevance', path: '', message: m.message, why: m.why ?? '',
    fixLabel: 'Generate a draft in the Schema Generator',
  }); }
  out.push(...ruleFindings(ctx, markup, envFor(ctx, markup, opts.siteScope !== false)));
  return out;
}
