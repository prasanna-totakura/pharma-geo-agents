// Checker (Part E): re-checks a generated block independently of the generator (the maker).
//   1. syntax, 2. Schema.org vocabulary, 3. site profile (rule categories), 4. visible parity (its own check,
//   not the generator's evidence), 5. library rules (validator pharma checks + the Part 27 checks below).
// A Blocked issue that can be removed is removed (auto-fixes may only remove), then the block is checked again.
// Anything still Blocked keeps the block out of the export. Every value gets an audit-trail row.
// Pure: no DB. Page text is untrusted data, never instructions.
import RULES from '@/config/rules.json';
import { validate } from './validator';
import { evaluate, type RuleEnv, type RuleRow } from './rules';
import { delAt, getAt, isRef, nodesOf, showPath, typesOf, type JsonObj, type Path } from './jsonld';
import { nrm, tokensIn, toks } from './text';
import { isGated } from './repository.config';
import { ownerOf, validatorCategory, validatorLevel, validatorReason, type CheckLevel, type Owner } from './severity';
import { generate, type GenerateResult } from './generator';
import type { Finding, Layer, PageContext, Severity } from './types';

const C = RULES.checker;
export type CheckStep = keyof typeof C.steps;
export const STEP_LABEL = C.steps as Record<CheckStep, string>;
export const STEPS = Object.keys(C.steps) as CheckStep[];

export interface CheckIssue {
  step: CheckStep; rule: string; level: Severity; path: string; message: string; reason: string; owner: Owner;
  /** Where to remove the value when the issue is Blocked and removable. */
  remove?: Path[];
}
export interface TrailRow {
  pageUrl: string; item: string; value: string; sourceText: string; selector: string;
  rule: string; checker: string; approval: 'Approved' | 'Needs MLR approval' | 'Not required';
}
export interface CheckResult {
  steps: Record<CheckStep, 'pass' | 'fail'>;
  issues: CheckIssue[];
  /** No Blocked issue, valid JSON and no vocabulary error. */
  exportable: boolean;
  trail: TrailRow[];
}

// ------------------------------------------------------------ library checks (Part 27 anti-patterns)

const re = (s: string) => new RegExp(s, 'i');
const PLACEHOLDER = re(C.placeholderPattern);
const RISK = re(C.riskWords), DISCLOSE = re(C.disclosureWords);
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap(strs) : typeof v === 'string' ? [v] : typeof v === 'number' ? [String(v)] : []);
const host = (u: string) => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };
const pageText = (ctx: PageContext) => `${ctx.title} ${ctx.h1} ${ctx.text} ${ctx.crumbs.map((c) => c.name).join(' ')} ${ctx.faq.map((q) => `${q.q} ${q.a}`).join(' ')}`;

/** Extra library checks that the validator does not run. Returned as validator-style findings. */
export function libraryChecks(json: string, ctx: PageContext): Finding[] {
  let root: unknown;
  try { root = JSON.parse(json); } catch { return []; }
  const out: Finding[] = [];
  const nodes = nodesOf(root);
  const byId = new Map(nodes.filter((x) => typeof x.n['@id'] === 'string').map((x) => [x.n['@id'] as string, x.n]));
  const text = pageText(ctx);
  const add = (rule: string, check: CheckLevel, layer: Layer, message: string, path: Path, subject: string, removable = true) => {
    const severity = validatorLevel(rule, check);
    out.push({ id: `${rule}:${path.join('.')}`, rule, severity, layer, message, path: showPath(path), category: validatorCategory(rule),
      reason: validatorReason(rule, severity, layer, subject, false), ...(removable ? { fix: { label: `Remove ${subject}`, op: { kind: 'remove' as const, path } } } : {}) });
  };
  const isDrug = (x: unknown) => typesOf(isRef(x) ? byId.get((x as { '@id': string })['@id']) : x).includes('Drug');
  const approvedUse = ctx.evidence['Drug.description']?.value ?? '';
  const market = (C.markets as Record<string, { codes: string[]; languages: string[] }>)[ctx.market ?? ''];

  for (const { n, path } of nodes) {
    const T = typesOf(n);
    // X2 / X24: a condition linked to the product outside the approved use.
    if (T.includes('MedicalCondition')) for (const k of ['possibleTreatment', 'drug']) {
      const links = Array.isArray(n[k]) ? (n[k] as unknown[]) : n[k] != null ? [n[k]] : [];
      links.forEach((l, i) => {
        if (!isDrug(l)) return;
        const cond = String(n.name ?? '');
        if (!cond || !approvedUse || !tokensIn(cond, approvedUse))
          add('offlabel-link', 'critical', 'pharma', `"${cond || 'This condition'}" links to the medicine through ${k}, but the approved use on the page does not name it. Only on-label links are allowed.`, Array.isArray(n[k]) ? [...path, k, i] : [...path, k], k);
      });
    }
    // X15: language and market must match the page's market.
    if (market) {
      for (const v of strs(n.inLanguage)) if (!market.languages.includes(v.toLowerCase().split('-')[0]))
        add('market-scope', 'critical', 'content', `inLanguage "${v}" does not match the audit market (${ctx.market}).`, [...path, 'inLanguage'], 'inLanguage');
      const areas = strs(n.areaServed).concat(strs((n.areaServed as JsonObj | undefined)?.name));
      for (const v of areas) if (!market.codes.some((c) => c.toLowerCase() === v.toLowerCase()))
        add('market-scope', 'critical', 'content', `areaServed "${v}" is outside the audit market (${ctx.market}).`, [...path, 'areaServed'], 'areaServed');
    }
    // X17: a prescription medicine with no safety information as page text (ISI in a JS drawer or an image).
    if (T.includes('Drug') && path.length <= 2 && ctx.text && !RISK.test(text))
      add('isi-hidden', 'critical', 'pharma', 'The schema describes a medicine, but the page shows no safety information as text. Important Safety Information in a script-only drawer or an image is not read by search or AI crawlers.', path, 'Drug', false);
    // X18: Physician for an individual doctor.
    if (T.includes('Physician') && !T.includes('IndividualPhysician') && (n.givenName || n.familyName || n.honorificPrefix || /^dr\.?\s|,\s*(md|do)\b/i.test(String(n.name ?? ''))))
      add('physician-individual', 'low', 'vocabulary', `"${n.name ?? 'This doctor'}" is an individual: use IndividualPhysician, not Physician (a practice).`, [...path, '@type'], 'Physician', false);
    // X19: placeholder or invisible identifiers (NDC, NCT, RxCUI).
    for (const k of C.identifierKeys) for (const v of strs(n[k])) {
      const visible = nrm(text).includes(nrm(v));
      if (PLACEHOLDER.test(v.trim()) || !visible)
        add('identifier-placeholder', 'critical', 'content', `${k} "${v}" ${PLACEHOLDER.test(v.trim()) ? 'looks like a placeholder' : 'is not visible on the page'}. Identifiers are never invented.`, [...path, k], k);
    }
    // X20: testimonials without visible disclosure.
    if (T.includes('Review') && !DISCLOSE.test(text))
      add('testimonial-disclosure', 'medium', 'pharma', 'A testimonial or review is marked up, but the page shows no disclosure (paid, compensated, actual patient).', path, 'Review');
    // X22: generic MedicalStudy when the design is known.
    if (T.length === 1 && T[0] === 'MedicalStudy')
      add('generic-study', 'medium', 'vocabulary', 'Use MedicalTrial (interventional) or MedicalObservationalStudy (observational) instead of the generic MedicalStudy.', [...path, '@type'], 'MedicalStudy', false);
    // X23: an entity owned by another domain redefined here (reference the owner's @id with a stub).
    const id = typeof n['@id'] === 'string' ? (n['@id'] as string) : '';
    const extra = Object.keys(n).filter((k) => !['@id', '@type', 'name', 'url', 'sameAs'].includes(k));
    // A file the page links to (a PI PDF on another host) takes its @id from its own url: not a redefined entity.
    const ownFile = typeof n.url === 'string' && id.startsWith(n.url as string);
    if (id && !ownFile && host(id) && host(ctx.origin) && host(id) !== host(ctx.origin) && extra.length)
      add('id-redefined', 'medium', 'relationships', `${T[0] ?? 'This entity'} ${id} belongs to ${host(id)} but is redefined here (${extra.join(', ')}). Reference it with a stub (@id, @type, name).`, path, '@id', false);
  }
  return out;
}

// ------------------------------------------------------------ independent visible parity

const IGNORE = new Set(C.parityIgnoreKeys);
/** Word forms: "tablets" matches "Tablet". */
const stem = (w: string) => w.replace(/(?<=[a-z]{3})(es|s)$/, '');
const visibleIn = (v: string, text: string) => { const h = new Set(toks(text).map(stem)); const n = toks(v).map(stem); return n.length > 0 && n.every((w) => h.has(w)); };
function parityIssues(root: unknown, ctx: PageContext): CheckIssue[] {
  const text = pageText(ctx), out: CheckIssue[] = [];
  for (const { n, path } of nodesOf(root)) for (const [k, v] of Object.entries(n)) {
    if (k.startsWith('@') || IGNORE.has(k)) continue;
    const vals = strs(v);
    vals.forEach((s, i) => {
      if (/^https?:\/\//.test(s) || /^\d{4}-\d{2}-\d{2}/.test(s) || s.length < 2) return;
      if (visibleIn(s, text)) return;
      // A value from an approved source (MLR-approved label text or the approved brand profile) is not page copy.
      const ev = ctx.evidence[`${typesOf(n)[0]}.${k}`];
      if (ev && (ev.source === 'approved' || ev.source === 'profile') && visibleIn(s, ev.value)) return;
      const p: Path = Array.isArray(v) ? [...path, k, i] : [...path, k];
      out.push({ step: 'visibleParity', rule: 'parity', level: 'blocked', path: showPath(p), owner: 'not_exportable', remove: [p],
        message: `${typesOf(n)[0] ?? 'Item'}.${k} "${s.slice(0, 80)}" is not visible on the page.`,
        reason: validatorReason('parity', 'blocked', 'content', k, false) });
    });
  }
  return out;
}

// ------------------------------------------------------------ check

const STEP_OF: Record<Layer, CheckStep | null> = {
  syntax: 'syntax', vocabulary: 'vocabulary', repository: 'siteProfile', google: null, pharma: 'libraryRules',
  content: 'libraryRules', relationships: 'libraryRules', relevance: 'libraryRules', crawl: null,
};
const PARITY_RULES = new Set(['text-not-visible', 'evidence-mismatch', 'question-hidden']);

function rowRemovals(root: unknown, r: RuleRow): Path[] {
  const it = r.item, out: Path[] = [];
  for (const { n, path } of nodesOf(root)) {
    const T = typesOf(n);
    const match = it.pageNode && it.type === 'WebPage' ? T.some((t) => /Page$/.test(t)) : !!it.type && T.includes(it.type);
    if (!match) continue;
    if (it.prop) { if (n[it.prop] !== undefined) out.push([...path, it.prop]); } else if (path.length) out.push(path);
  }
  return out;
}

export interface CheckOptions { env: RuleEnv; /** "Type.prop" values with MLR approval recorded. */ approved?: Set<string> }

export function check(json: string, ctx: PageContext, o: CheckOptions): CheckResult {
  const issues: CheckIssue[] = [];
  let root: unknown = null;
  try { root = JSON.parse(json); } catch { /* reported by the validator as json-invalid */ }
  const v = validate(json, { ctx });
  for (const f of [...v.findings, ...libraryChecks(json, ctx)]) {
    const step = PARITY_RULES.has(f.rule) ? 'visibleParity' : STEP_OF[f.layer];
    if (!step || f.severity === 'note') continue;
    issues.push({ step, rule: f.rule, level: f.severity, path: f.path, message: f.message, reason: f.reason ?? '', owner: ownerOf(f),
      remove: f.fix?.op.kind === 'remove' ? [f.fix.op.path] : undefined });
  }
  const rows = root ? evaluate(ctx, json, o.env) : [];
  for (const r of rows) {
    if (r.state !== 'blocked') continue;
    if (r.category === 'restricted' && o.approved?.has(r.label)) continue;
    const restricted = r.category === 'restricted';
    issues.push({ step: 'siteProfile', rule: restricted ? 'rule-restricted' : 'rule-not-allowed', level: 'blocked', path: r.label, owner: restricted ? 'mlr' : 'not_exportable',
      message: restricted ? `${r.label} is a Restricted value with no recorded MLR approval.` : `${r.label} is Not allowed on this site type.`,
      reason: restricted ? `Blocked – ${r.label} is a Restricted property and has no approved source (rule categories).` : `Blocked – ${r.label} is a Not allowed item (rule categories).`,
      remove: rowRemovals(root, r) });
  }
  // The checker's own parity check; where the validator reports the same value, the checker supplies the removal.
  if (root) for (const x of parityIssues(root, ctx)) {
    const same = issues.find((i) => i.path === x.path);
    if (!same) issues.push(x);
    else if (same.level === 'blocked' && !same.remove) same.remove = x.remove;
  }
  const steps = Object.fromEntries(STEPS.map((s) => [s, issues.some((i) => i.step === s && (i.level === 'blocked' || i.level === 'high')) ? 'fail' : 'pass'])) as CheckResult['steps'];
  if (!root) steps.syntax = 'fail';
  const exportable = !!root && !issues.some((i) => i.level === 'blocked') && steps.vocabulary === 'pass';
  return { steps, issues, exportable, trail: root ? trail(root, ctx, rows, issues, o.approved) : [] };
}

function trail(root: unknown, ctx: PageContext, rows: RuleRow[], issues: CheckIssue[], approved?: Set<string>): TrailRow[] {
  const out: TrailRow[] = [];
  const CAT = RULES.categories as Record<string, { label: string }>;
  for (const { n, path } of nodesOf(root)) {
    const T = typesOf(n)[0];
    if (!T) continue;
    for (const [k, v] of Object.entries(n)) {
      if (k.startsWith('@')) continue;
      const vals = strs(v);
      const value = vals.length ? vals.join(' | ') : isRef(v) ? `→ ${(v as { '@id': string })['@id']}` : Array.isArray(v) && v.every(isRef) ? v.map((x) => `→ ${(x as { '@id': string })['@id']}`).join(' | ') : '';
      if (!value) continue;
      const item = `${T}.${k}`;
      const ev = ctx.evidence[item];
      const row = rows.find((r) => r.label === item || (r.item.pageNode && /Page$/.test(T) && r.label === `Page.${k}`));
      const p = showPath([...path, k]);
      const hit = issues.filter((i) => i.path === p || i.path.startsWith(`${p} ›`) || i.path === item);
      const restricted = row?.category === 'restricted' || isGated(T, k);
      out.push({
        pageUrl: ctx.url, item, value: value.slice(0, 300),
        sourceText: ev ? ev.value.slice(0, 300) : value.startsWith('→') ? 'Link to another item (@id)' : `${ev ? '' : 'Structure or approved profile'}`,
        selector: ev?.selector ?? '',
        rule: row ? `${CAT[row.category]?.label ?? row.category} (${row.item.id})` : 'Validator only (not in the rule categories)',
        checker: hit.length ? `Fail: ${hit.map((i) => i.reason || i.message).join(' / ')}` : 'Pass',
        approval: !restricted ? 'Not required' : ev?.source === 'approved' || approved?.has(item) || row?.approved ? 'Approved' : 'Needs MLR approval',
      });
    }
  }
  return out;
}

// ------------------------------------------------------------ maker → checker loop

export type Removed = { path: string; reason: string; owner: Owner };
export interface MadeAndChecked { generated: GenerateResult; json: string; check: CheckResult; removed: Removed[] }

/** Generate (maker), check (checker), remove what is Blocked and removable, check again. Never adds a value. */
export function makeAndCheck(ctx: PageContext, o: CheckOptions & { gen?: Parameters<typeof generate>[1]; json?: string }): MadeAndChecked {
  const generated = generate(ctx, o.gen);
  return { generated, ...fixLoop(o.json ?? generated.json, ctx, o) };
}

export function fixLoop(json: string, ctx: PageContext, o: CheckOptions) {
  const removed: Removed[] = [];
  let c = check(json, ctx, o);
  for (let round = 0; round < C.maxFixRounds && !c.exportable; round++) {
    // Restricted values without approval are kept out of the export (held for MLR); other Blocked values are removed.
    const fixable = c.issues.filter((i) => i.level === 'blocked' && i.remove?.length);
    if (!fixable.length) break;
    let root: unknown;
    try { root = JSON.parse(json); } catch { break; }
    // Remove deepest paths first, and later array items before earlier ones, so paths stay valid.
    const paths = fixable.flatMap((i) => i.remove!.map((p) => ({ p, i })))
      .filter(({ p }) => getAt(root, p) !== undefined)
      .sort((a, b) => b.p.length - a.p.length || String(b.p.at(-1)).localeCompare(String(a.p.at(-1)), undefined, { numeric: true }));
    const seen = new Set<string>();
    for (const { p, i } of paths) {
      const key = p.join('.');
      if (seen.has(key)) continue;
      seen.add(key); delAt(root, p); removed.push({ path: showPath(p), reason: i.reason || i.message, owner: i.owner });
    }
    if (!seen.size) break;
    json = JSON.stringify(root, null, 2);
    c = check(json, ctx, o);
  }
  return { json, check: c, removed };
}
