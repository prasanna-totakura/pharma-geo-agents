// Pharma schema validator (validator skill). Deterministic: no LLM, no network.
// Production fix from logic doc section 11: every applicable check runs on every value.
import {
  APPROVAL_CLAIM_RE, APPROVAL_TYPES, CLAIM_RE, DISEASE_RE, ENTITY_RANGE, ENUMS, GOOGLE, NO_GOOGLE_FEATURE_RE, REPO_TYPES, RX_PAGE_TYPES, isGated, requiredFor,
} from '../repository.config';
import { isEnumMember, isKnownType, propsFor, supersededBy } from '../vocab';
import { extractScript, isRef, nodesOf, showPath, topNodes, typesOf, type JsonObj, type Path } from '../jsonld';
import { orgId } from '../ids';
import { nrm, short, tokensIn, valuesAgree } from '../text';
import { diagnosticScore, isBlocking, sortFindings } from '../score';
import type { Finding, Fix, GoogleRow, Layer, PageContext, Severity, ValidationResult } from '../types';

export const REVIEW_NOTE =
  'Human review required. MLR approval is needed where gated or approval-type content is present. Nothing is published automatically.';

const URL_PROPS = new Set(['url', 'thumbnailUrl', 'logo', 'contentUrl', 'embedUrl', 'item', 'sameAs']);
const DATE_PROPS = new Set(['datePublished', 'dateModified', 'uploadDate', 'lastReviewed', 'guidelineDate']);
const TEXT_PROPS = new Set(['name', 'headline', 'nonProprietaryName', 'activeIngredient', 'alternateName', 'description', 'text', 'dosageForm', 'jobTitle']);
const ENUM_PROPS: Record<string, readonly string[]> = {
  prescriptionStatus: ENUMS.prescriptionStatus, audienceType: ENUMS.audienceType, status: ENUMS.status, trialDesign: ENUMS.trialDesign,
};
const STUDY_TYPES = new Set(['MedicalTrial', 'MedicalStudy', 'MedicalObservationalStudy']);
const stripSchema = (v: string) => v.replace(/^https?:\/\/schema\.org\//, '');

/** Corpus = visible text + title + H1 + evidence + breadcrumb + approved brand profile. */
export function corpusOf(ctx: PageContext) {
  return nrm([
    ctx.text, ctx.title, ctx.h1,
    ...Object.values(ctx.evidence).map((e) => e.value),
    ...ctx.crumbs.map((c) => c.name),
    ...ctx.faq.flatMap((q) => [q.q, q.a]),
    ctx.profile.brand, ctx.profile.molecule, ctx.profile.organisation,
  ].filter(Boolean).join(' '));
}

/** Page evidence usable by fixes: detected on the page or approved. Never LLM-only or guessed. */
export const pageEvidence = (ctx: PageContext | undefined, key: string) => {
  const e = ctx?.evidence[key];
  return e && (e.source === 'detected' || e.source === 'approved' || e.source === 'profile') ? e : undefined;
};

export interface ValidateOptions { ctx?: PageContext }

export function validate(text: string, opts: ValidateOptions = {}): ValidationResult {
  const ctx = opts.ctx;
  const findings: Finding[] = [];
  const google: GoogleRow[] = [];
  const typesSeen: string[] = [];
  const idCount = new Map<string, number>();
  const add = (rule: string, severity: Severity, layer: Layer, message: string, path: Path | null, fix?: Fix, why?: string) => {
    const base = `${rule}:${path ? path.join('.') : ''}`;
    const n = idCount.get(base) ?? 0;
    idCount.set(base, n + 1);
    findings.push({ id: n ? `${base}#${n}` : base, rule, severity, layer, message, path: path ? showPath(path) : '', fix, why });
  };
  const finish = (parsed: unknown, broken: boolean): ValidationResult => {
    const { buckets, score } = diagnosticScore(findings);
    return {
      parsed, broken, findings: sortFindings(findings), types: [...new Set(typesSeen)], google,
      buckets, score: broken ? 0 : score, blocked: findings.some(isBlocking), reviewNote: REVIEW_NOTE,
    };
  };

  const raw = String(text ?? '').trim();
  if (!raw) return { ...finish(null, false), empty: true };

  // 1. Syntax
  const { body, extracted } = extractScript(raw);
  if (extracted) add('script-extracted', 'info', 'syntax', 'Extracted JSON-LD from a <script type="application/ld+json"> block.', null);
  let o: unknown;
  try {
    o = JSON.parse(body);
  } catch (e) {
    const tc = /,\s*[}\]]/.test(body);
    add('json-invalid', 'critical', 'syntax',
      tc ? 'Invalid JSON: trailing comma before a closing bracket. Consumers discard the whole block.' : `Invalid JSON: ${(e as Error).message}`,
      null, tc ? { label: 'Remove trailing commas', op: { kind: 'removeTrailingCommas' } } : undefined,
      'If JSON-LD does not parse, none of it is used.');
    return finish(null, true);
  }
  if (Array.isArray(o)) add('top-array', 'low', 'syntax', 'Top level is an array; prefer a single object with @graph.', null);
  const root = (Array.isArray(o) ? o[0] : o) as JsonObj | undefined;
  const rootPath: Path = Array.isArray(o) ? [0] : [];
  const c = root?.['@context'];
  if (!root || c == null) add('context-missing', 'high', 'syntax', 'Missing @context.', rootPath, { label: 'Add "@context": "https://schema.org"', op: { kind: 'addContext' } });
  else if (typeof c !== 'string' || !/^https?:\/\/schema\.org\/?$/.test(c)) add('context-other', 'medium', 'syntax', `@context is not Schema.org (${short(JSON.stringify(c), 60)}).`, [...rootPath, '@context']);
  else if (c.startsWith('http:')) add('context-http', 'low', 'syntax', 'Use https://schema.org as @context.', [...rootPath, '@context'], { label: 'Use https', op: { kind: 'set', path: [...rootPath, '@context'], value: 'https://schema.org' } });

  const corpus = ctx ? corpusOf(ctx) : null;
  const corpusDiseases = new Set(corpus ? [...corpus.matchAll(new RegExp(DISEASE_RE.source, 'gi'))].map((m) => nrm(m[0])) : []);
  const nodes = nodesOf(o);
  const tops = new Set(topNodes(o));
  const defs = new Map<string, { n: JsonObj; path: Path }[]>();
  const noGoogle = new Set<string>();
  const rxPage = !!ctx && RX_PAGE_TYPES.has(ctx.pageType);
  const org = ctx ? orgId(ctx.origin) : null;

  for (const { n, path } of nodes) {
    const types = typesOf(n);
    const keys = Object.keys(n).filter((k) => !k.startsWith('@'));
    const id = typeof n['@id'] === 'string' ? (n['@id'] as string) : null;
    if (id && keys.length) defs.set(id, [...(defs.get(id) ?? []), { n, path }]);
    const primary = types[0];

    // 2-5 per type
    for (const T of types) {
      typesSeen.push(T);
      if (!isKnownType(T) && !isEnumMember(T)) {
        add('type-unknown', 'high', 'vocabulary', `Unknown or misspelled type "${T}".`, [...path, '@type'], undefined, 'Consumers ignore types that are not in the Schema.org vocabulary.');
        continue;
      }
      const sup = supersededBy(T);
      if (sup) add('type-superseded', 'low', 'vocabulary', `"${T}" is superseded in Schema.org; use "${sup}".`, [...path, '@type']);
      const allowed = propsFor(T);
      if (!allowed) add('vocab-not-loaded', 'info', 'vocabulary', `Property data for ${T} is not loaded; property check skipped.`, path);
      else for (const k of keys) {
        if (!allowed.has(k))
          add('prop-not-allowed', 'high', 'vocabulary', `"${k}" is not a Schema.org property of ${T}.`, [...path, k],
            { label: `Remove "${k}"`, op: { kind: 'remove', path: [...path, k] } }, 'Unsupported properties are ignored and signal low-quality markup.');
        else if (supersededBy(k)) add('prop-superseded', 'low', 'vocabulary', `"${k}" is superseded; use "${supersededBy(k)}".`, [...path, k]);
      }

      // 4. Google eligibility (never scored)
      const g = GOOGLE[T];
      if (g) {
        const miss = g.required.filter((r) => n[r] == null);
        if (miss.length) {
          const ev = miss.map((m) => pageEvidence(ctx, `${T}.${m}`));
          const canFix = ev.every(Boolean);
          add('google-required', 'high', 'google', `${T} is missing ${miss.join(', ')} required for Google ${g.feature}.`, path,
            canFix ? { label: `Add ${miss.join(', ')} from page evidence`, op: { kind: 'setMany', path, values: Object.fromEntries(miss.map((m, i) => [m, ev[i]!.value])) } } : undefined,
            canFix ? 'Values were found on the page.' : 'Values must come from approved content; the agent will not invent them.');
        }
        google.push({ type: T, feature: g.feature, ok: !miss.length, missing: miss, note: g.note ?? '' });
      } else if (!noGoogle.has(T) && !['ListItem', 'Question', 'Answer', 'DrugStrength'].includes(T)) {
        // Every type gets a row, so the table is complete (no row ≠ not checked).
        noGoogle.add(T);
        google.push({ type: T, feature: 'None', ok: null, missing: [], note: NO_GOOGLE_FEATURE_RE.test(T) || T === 'Substance' ? 'Valid vocabulary; no Google rich result feature for medical types.' : 'Valid vocabulary; no Google rich result feature.' });
      }

      // 3. Repository required properties (top-level nodes with content)
      if (tops.has(n) && keys.length && REPO_TYPES.has(T)) {
        const gReq = GOOGLE[T]?.required ?? [];
        const miss = requiredFor(T).filter((r) => n[r] == null && !gReq.includes(r));
        if (miss.length) {
          const ev = miss.map((m) => pageEvidence(ctx, `${T}.${m}`));
          const canFix = ev.every(Boolean) && !miss.some((m) => isGated(T, m));
          add('repo-required', 'high', 'repository', `${T} is missing ${miss.map((m) => `"${m}"`).join(', ')}, required by the Pharma Schema Repository.`, path,
            canFix ? { label: `Add ${miss.join(', ')} from the page`, op: { kind: 'setMany', path, values: Object.fromEntries(miss.map((m, i) => [m, ev[i]!.value])) } } : undefined,
            canFix ? `The value is shown on the page: ${ev.map((e) => `"${short(e!.value, 40)}"`).join(', ')}.` : 'The value must come from visible or approved content; the agent will not invent it.');
        }
      }

      // 5. Pharma: Product/Offer on prescription-medicine pages (Q4: critical, blocks)
      if ((T === 'Product' || T === 'Offer') && rxPage)
        add('rx-commercial', 'critical', 'pharma', `${T} markup on a prescription-medicine page (${ctx!.pageType}).`, path,
          path.length ? { label: `Remove ${T}`, op: { kind: 'remove', path } } : undefined,
          'Prescription medicines are not retail products; a copay or support programme is not an offer.');
      // Approval-type entity (C5)
      if (APPROVAL_TYPES.has(T) && keys.length) {
        const ev = Object.entries(ctx?.evidence ?? {}).some(([k, e]) => k.startsWith(`${T}.`) && (e.source === 'detected' || e.source === 'approved'));
        if (ev) add('approval-entity', 'info', 'pharma', `${T} is an approval-type entity with page evidence; MLR review required before publishing.`, path);
        else add('approval-entity', 'critical', 'pharma', `${T} is an approval-type entity with no approved evidence.`, path,
          path.length ? { label: `Remove ${T}`, op: { kind: 'remove', path } } : undefined, 'Label-backed content must trace to an approved source.');
      }
    }

    // Value checks: every check on every value (C1)
    for (const k of keys) {
      const v = n[k];
      const strings = (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === 'string');
      const kp: Path = [...path, k];
      let criticalOnValue = false;

      if (isGated(primary ?? '', k)) {
        const ev = primary ? pageEvidence(ctx, `${primary}.${k}`) : undefined;
        if (ev) add('gated-evidenced', 'info', 'pharma', `"${k}" is a gated medical property with page evidence; MLR review required before publishing.`, kp);
        else {
          criticalOnValue = true;
          add('gated-unsupported', 'critical', 'pharma', `"${k}" is a gated medical property with no approved evidence. Blocked from implementation-ready status.`, kp,
            { label: `Remove unsupported "${k}"`, op: { kind: 'remove', path: kp } }, 'Dosing, safety, indication and similar values must trace to approved content.');
        }
      }
      if (k === 'pregnancyCategory') add('pregnancy-category', 'medium', 'pharma', 'pregnancyCategory reflects legacy letter categories; check current labelling rules before use.', kp);
      if (k === 'recognizingAuthority' && typeof v === 'string')
        add('recognizing-authority', 'medium', 'relationships', `recognizingAuthority is plain text ("${short(v, 40)}"). It means the authority that recognises the entity (for example a regulator), not the manufacturer; use manufacturer → Organization @id for the company.`, kp,
          { label: 'Remove recognizingAuthority', op: { kind: 'remove', path: kp } }, 'A misused property states a relationship that is not true.');
      if (ENTITY_RANGE[k] && typeof v === 'string' && (v.length > 40 || /[.!?]\s|\b(intended|only|this site)\b/i.test(v)))
        add('value-type', 'medium', 'vocabulary', `"${k}" expects a ${ENTITY_RANGE[k]}, not a sentence ("${short(v, 60)}").`, kp, undefined,
          k === 'geographicArea' ? 'Use an AdministrativeArea such as {"@type": "Country", "name": "United States"}.' : `Use a ${ENTITY_RANGE[k]} entity with a name.`);
      if (k === 'manufacturer' && typeof v === 'string')
        add('manufacturer-text', 'medium', 'relationships', 'manufacturer is plain text; link the Organization entity by @id.', kp,
          org ? { label: 'Link to Organization @id', op: { kind: 'set', path: kp, value: { '@id': org } } } : undefined);

      for (const s of strings) {
        if (URL_PROPS.has(k) && !/^https?:\/\//.test(s)) add('url-relative', 'medium', 'vocabulary', `"${k}" should be an absolute URL.`, kp);
        if (DATE_PROPS.has(k) && !/^\d{4}-\d{2}-\d{2}/.test(s)) add('date-format', 'medium', 'vocabulary', `"${k}" should be an ISO 8601 date (YYYY-MM-DD).`, kp);
        if (k === 'duration' && !/^P/.test(s)) add('duration-format', 'medium', 'vocabulary', '"duration" should be ISO 8601 (e.g. PT2M).', kp);
        const allowedEnum = ENUM_PROPS[k];
        if (allowedEnum && (k !== 'status' || STUDY_TYPES.has(primary ?? '')) && !allowedEnum.includes(stripSchema(s) as never))
          add('enum-value', 'medium', 'vocabulary', `${k} must be one of: ${allowedEnum.join(', ')}.`, kp);

        if (CLAIM_RE.test(s)) {
          criticalOnValue = true;
          const inQA = types.includes('Answer') || types.includes('Question');
          const qPath = types.includes('Answer') ? path.slice(0, -1) : path;
          add('claim', 'critical', 'pharma', `Promotional, comparative or absolute claim: "${short(s)}".`, kp,
            { label: inQA ? 'Remove this question' : `Remove "${k}"`, op: { kind: 'remove', path: inQA ? qPath : kp } }, 'Claims need substantiation and MLR approval.');
        }
        if (!CLAIM_RE.test(s) && APPROVAL_CLAIM_RE.test(s))
          add('approval-claim', 'high', 'pharma', `Approval or indication claim in markup: "${short(s)}". MLR review required.`, kp,
            undefined, 'Statements such as "FDA-approved", "approved to treat" or "indicated for" are regulated claims: structured data repeats them out of context, so MLR must approve the wording.');
        if (corpus && k === 'description') {
          const named = [...s.matchAll(new RegExp(DISEASE_RE.source, 'gi'))].map((m) => nrm(m[0]));
          const unsupported = named.filter((d) => !corpusDiseases.has(d));
          if (unsupported.length) {
            criticalOnValue = true;
            add('off-label', 'critical', 'pharma', `Medical statement not supported by visible content (possible off-label: ${[...new Set(unsupported)].join(', ')}): "${short(s)}".`, kp,
              { label: 'Remove description', op: { kind: 'remove', path: kp } }, 'Structured data must not state indications that the approved page does not.');
          }
        }
        // 6. Content consistency (skipped where a critical finding already covers this value)
        if (criticalOnValue || !ctx) continue;
        const ev = primary ? ctx.evidence[`${primary}.${k}`] : undefined;
        if (ev && !isGated(primary!, k) && (ev.source === 'detected' || ev.source === 'approved') && nrm(stripSchema(ev.value)) !== nrm(stripSchema(s)) && !valuesAgree(stripSchema(ev.value), stripSchema(s))) {
          add('evidence-mismatch', 'medium', 'content', `"${k}" is "${short(s, 60)}", but the page shows "${short(ev.value, 60)}".`, kp,
            { label: `Use the page value ("${short(ev.value, 40)}")`, op: { kind: 'set', path: kp, value: k === 'prescriptionStatus' ? `https://schema.org/${stripSchema(ev.value)}` : ev.value } },
            `Markup values must match the visible, approved content (detected in ${ev.selector}).`);
        } else if (!ev && TEXT_PROPS.has(k) && s.length > 2 && !nrm(corpus).includes(nrm(s)) && !tokensIn(s.split(/\s+/).filter((w) => w.length > 3).join(' ') || s, corpus)) {
          if (types.includes('Question'))
            add('question-hidden', 'high', 'content', `Question not visible on the page: "${short(s, 70)}".`, path,
              path.length ? { label: 'Remove hidden question', op: { kind: 'remove', path } } : undefined, 'Markup must describe visible content.');
          else if (!types.includes('Answer'))
            add('text-not-visible', 'medium', 'content', `"${k}" value not found in visible content: "${short(s, 70)}".`, kp, undefined, 'Check against the page; change the page or the markup.');
        }
      }
    }
  }

  // 6. Audience on HCP pages
  if (ctx?.audience === 'Clinician') {
    for (const { n, path } of nodes) {
      const a = n.medicalAudience as JsonObj | undefined;
      const at = a && typeof a === 'object' ? a.audienceType : undefined;
      if (typeof at === 'string' && stripSchema(at) !== 'Clinician')
        add('audience-conflict', 'high', 'content', `medicalAudience "${at}" conflicts with an HCP page.`, [...path, 'medicalAudience', 'audienceType'],
          { label: 'Set audienceType to Clinician', op: { kind: 'set', path: [...path, 'medicalAudience', 'audienceType'], value: 'Clinician' } });
    }
  }

  // 7. Entity relationships
  for (const [id, ds] of defs) {
    if (ds.length < 2) continue;
    const names = new Set(ds.map((d) => d.n.name).filter((x) => x != null).map(String));
    const tys = new Set(ds.map((d) => typesOf(d.n).join()));
    if (names.size > 1 || tys.size > 1) {
      const pick = pageEvidence(ctx, 'Organization.name')?.value;
      const keep = pick && [...names].some((x) => valuesAgree(x, pick)) ? pick : undefined;
      add('id-conflict', 'high', 'relationships', `@id ${id} is defined ${ds.length} times with conflicting values (${[...names].join(' / ') || [...tys].join(' / ')}).`, ds[1].path,
        ds.every((d) => d.path.length) ? { label: keep ? `Merge into one node ("${keep}")` : 'Merge into one node (keep the first name)', op: { kind: 'merge', paths: ds.map((d) => d.path) } } : undefined,
        'Consumers cannot tell which values are correct.');
    } else add('id-duplicate', 'low', 'relationships', `@id ${id} is defined ${ds.length} times; consider one definition.`, ds[1].path);
  }
  const refs = new Set(nodes.filter(({ n }) => isRef(n)).map(({ n }) => n['@id'] as string));
  const elsewhere = new Set(ctx?.siteIds ?? []);
  for (const r of refs) {
    if (defs.has(r)) continue;
    if (elsewhere.has(r)) add('ref-elsewhere', 'info', 'relationships', `Reference to ${r} is defined on another page or block of the site.`, null);
    else add('ref-dangling', 'medium', 'relationships', `@id ${r} is referenced but not defined in this markup or anywhere else on the site.`, null, undefined,
      'A reference that points to nothing breaks the link between entities. Add the entity or remove the reference.');
  }
  // Substance used for a marketed medicine (Repository rule: use Drug when a specific medicine is the main subject).
  const brandEv = ctx ? (pageEvidence(ctx, 'Drug.name')?.value ?? ctx.profile.brand) : undefined;
  for (const { n, path } of nodes) {
    if (!typesOf(n).includes('Substance') || typesOf(n).includes('Drug')) continue;
    const nm = typeof n.name === 'string' ? n.name : '';
    if (/[®™]/.test(nm) || (brandEv && nm && valuesAgree(nm.replace(/[®™]/g, ''), brandEv)) || (ctx && RX_PAGE_TYPES.has(ctx.pageType) && nm))
      add('substance-for-drug', 'high', 'repository', `Substance is used for the marketed medicine "${short(nm, 50)}". Use Drug when a specific marketed medicine is the main subject.`, [...path, '@type'], undefined,
        'Substance describes a chemical substance; consumers do not read it as a medicine with a brand, prescription status and manufacturer.');
  }
  // Library rules (docs/pharma-medical-schema-library.md, Part 1.2 and Part 4.4).
  const all = nodes.map(({ n }) => n);
  const hasType = (t: string) => all.some((n) => typesOf(n).includes(t));
  const filled = (n: JsonObj, k: string) => n[k] != null && n[k] !== '' && !(Array.isArray(n[k]) && !(n[k] as unknown[]).length);
  // R2 · RULE-FAIR-BALANCE: benefit (indication) needs risk on the same page.
  const benefit = nodes.find(({ n }) => filled(n, 'indication') || typesOf(n).includes('ApprovedIndication'));
  const risk = all.some((n) => ['warning', 'contraindication', 'adverseOutcome', 'seriousAdverseOutcome'].some((k) => filled(n, k))) || hasType('MedicalContraindication');
  if (benefit && !risk)
    add('fair-balance', 'critical', 'pharma', 'Indication in markup with no risk information (warning, contraindication or adverse outcome) on the same page.', benefit.path, undefined,
      'Library R2 / RULE-FAIR-BALANCE: benefit claims need balanced risk information from the same approved content.');
  // R6 · RULE-NO-RATING-RX: no Review / AggregateRating on a prescription Drug.
  const rxDrug = (n: JsonObj) => typesOf(n).includes('Drug') && (/PrescriptionOnly/.test(String(n.prescriptionStatus ?? '')) || rxPage);
  for (const { n, path } of nodes) {
    if (!rxDrug(n)) continue;
    for (const k of ['review', 'aggregateRating']) if (n[k] != null)
      add('rx-rating', 'critical', 'pharma', `${k} on a prescription Drug.`, [...path, k], { label: `Remove ${k}`, op: { kind: 'remove', path: [...path, k] } },
        'Library R6 / RULE-NO-RATING-RX: ratings on Rx products create adverse event reporting obligations and promotional risk.');
  }
  if (rxPage || all.some((n) => typesOf(n).includes('Drug') && /PrescriptionOnly/.test(String(n.prescriptionStatus ?? ''))))
    for (const { n, path } of nodes) if (path.length && (typesOf(n).includes('Review') || typesOf(n).includes('AggregateRating')) && !path.includes('review') && !path.includes('aggregateRating'))
      add('rx-rating', 'critical', 'pharma', `${typesOf(n)[0]} on a prescription-medicine page.`, path, { label: `Remove ${typesOf(n)[0]}`, op: { kind: 'remove', path } },
        'Library R6 / RULE-NO-RATING-RX: no patient ratings or reviews for prescription medicines.');
  // R4 · RULE-NO-PRODUCT: no Drug node on an unbranded disease page (no brand visible).
  if (ctx && ctx.pageType === 'Disease education' && !ctx.profile.brand && !ctx.evidence['Drug.name'] && !/[®™]/.test(`${ctx.title} ${ctx.h1}`))
    for (const { n, path } of nodes) if (typesOf(n).includes('Drug') && typeof n.name === 'string' && !nrm(`${ctx.text} ${ctx.title} ${ctx.h1}`).includes(nrm(n.name)))
      add('unbranded-drug', 'critical', 'pharma', `Drug "${short(n.name, 40)}" on an unbranded disease page that names no brand.`, path, path.length ? { label: 'Remove Drug', op: { kind: 'remove', path } } : undefined,
        'Library R4 / RULE-NO-PRODUCT: unbranded (help-seeking) disease pages must not link to a product.');
  // R9 · RULE-AE-CONTACT: an AE reporting line on the page belongs on the Organization.
  const aeLine = ctx?.evidence['ContactPoint.telephone'];
  if (aeLine && hasType('Organization') && !all.some((n) => typesOf(n).includes('ContactPoint') && /adverse|safety|side effect/i.test(String(n.contactType ?? ''))))
    add('ae-contact', 'medium', 'repository', `The page shows an adverse event reporting line (${short(aeLine.value, 30)}), but no Organization ContactPoint for adverse event reporting.`, null, undefined,
      'Library R9 / RULE-AE-CONTACT: every product site shows how to report adverse events; model it as a ContactPoint on the Organization.');

  // Unlinked entities: several top-level nodes with no @id and nothing linking them.
  const topList = topNodes(o).filter((n) => Object.keys(n).some((k) => !k.startsWith('@')));
  const linkProps = ['mainEntity', 'about', 'isPartOf', 'publisher', 'manufacturer', 'mainEntityOfPage', 'medicalAudience', 'breadcrumb', 'author', 'reviewedBy', 'subjectOf'];
  if (topList.length > 1) {
    const noId = topList.filter((n) => !n['@id']);
    const linked = topList.some((n) => linkProps.some((k) => n[k] != null && typeof n[k] === 'object'));
    if (noId.length > 1 && !linked)
      add('entities-unlinked', 'medium', 'relationships', `${topList.length} top-level entities (${topList.map((n) => typesOf(n)[0]).join(', ')}) have ${noId.length === topList.length ? 'no @id and ' : ''}no links between them (mainEntity, about, publisher).`, null, undefined,
        'Without @id references, consumers cannot tell which medicine the page is about or who publishes it. Give each entity an @id and link them.');
  }
  const pageNode = topList.find((n) => typesOf(n).some((t) => ['MedicalWebPage', 'WebPage', 'AboutPage', 'CollectionPage'].includes(t)));
  const subject = topList.find((n) => typesOf(n).some((t) => ['Drug', 'Substance', 'MedicalCondition', 'MedicalTrial'].includes(t)));
  if (pageNode && subject && !pageNode.mainEntity && !pageNode.about)
    add('page-no-main-entity', 'medium', 'relationships', `The ${typesOf(pageNode)[0]} does not link to the ${typesOf(subject)[0]} it is about (no mainEntity / about).`, null, undefined,
      'Link the page node to its main subject by @id: "mainEntity": {"@id": "…#drug"}.');
  topNodes(o).forEach((n, i) => {
    if (typesOf(n).includes('MedicalAudience') && !Array.isArray(o) && !Array.isArray((o as JsonObj)['@graph'])) return; // root node: nothing to attach to
    if (typesOf(n).includes('MedicalAudience'))
      add('audience-standalone', 'medium', 'relationships', 'MedicalAudience is a separate top-level node; attach it to the page as MedicalWebPage.medicalAudience.', Array.isArray(o) ? [i] : ['@graph', i], undefined,
        'A standalone audience node says nothing about which page it applies to.');
  });
  const byType = new Map<string, JsonObj[]>();
  for (const n of topList) if (!n['@id']) { const t = typesOf(n)[0]; if (t) byType.set(t, [...(byType.get(t) ?? []), n]); }
  for (const [t, ns] of byType) if (ns.length > 1 && !['ListItem', 'Question'].includes(t))
    add('duplicate-entity', 'medium', 'relationships', `${ns.length} ${t} nodes on the same page with no @id (${ns.map((n) => short(String(n.name ?? '?'), 30)).join(' / ')}).`, null, undefined,
      'Unidentified duplicates read as unrelated or conflicting entities. Give each an @id, or keep one.');

  const looseOrgs = new Set(nodes.filter(({ n }) => !n['@id'] && typesOf(n).includes('Organization') && n.name).map(({ n }) => nrm(n.name)));
  if (looseOrgs.size > 1) add('orgs-unlinked', 'medium', 'relationships', 'Several unlinked Organization entities with different names.', null);

  return finish(o, false);
}
