// Pharma schema validator (validator skill). Deterministic: no LLM, no network.
// Production fix from logic doc section 11: every applicable check runs on every value.
import {
  APPROVAL_CLAIM_RE, APPROVAL_TYPES, CLAIM_RE, DISEASE_RE, ENTITY_RANGE, ENUMS, GOOGLE, NO_GOOGLE_FEATURE_RE, REPO_TYPES, RX_PAGE_TYPES, isGated, requiredFor,
} from '../repository.config';
import { isEnumMember, isKnownType, propsFor, supersededBy } from '../vocab';
import { extractScript, isRef, nodesOf, showPath, topNodes, typesOf, type JsonObj, type Path } from '../jsonld';
import { orgId } from '../ids';
import { nrm, short, tokensIn, valuesAgree } from '../text';
import { isBlocking, sortFindings } from '../score';
import type { Finding, Fix, GoogleRow, Layer, PageContext, ValidationResult } from '../types';
import { validatorCategory, validatorLevel, validatorReason, type CheckLevel } from '../severity';
import { M, type Msg } from '../messages';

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
  const add = (rule: string, check: CheckLevel, layer: Layer, msg: Msg, path: Path | null, fix?: Fix, why?: string) => {
    const base = `${rule}:${path ? path.join('.') : ''}`;
    const n = idCount.get(base) ?? 0;
    idCount.set(base, n + 1);
    const severity = validatorLevel(rule, check);
    // A Restricted value the page shows (gated-evidenced, evidenced approval entity): Blocked, waiting for MLR approval.
    const pending = rule === 'gated-evidenced' || (rule === 'approval-entity' && check === 'info');
    const strs = (path ?? []).filter((x): x is string => typeof x === 'string' && !x.startsWith('@'));
    const subject = strs.length ? strs[strs.length - 1] : '';
    findings.push({ id: n ? `${base}#${n}` : base, rule, severity, layer, message: msg.message, path: path ? showPath(path) : '', fix, why: why ?? msg.why,
      reason: validatorReason(rule, severity, layer, subject || (rule === 'approval-entity' ? msg.message.split(' ')[1] : ''), pending), category: validatorCategory(rule), pending });
  };
  const finish = (parsed: unknown, broken: boolean): ValidationResult => {
    return {
      parsed, broken, findings: sortFindings(findings), types: [...new Set(typesSeen)], google,
      blocked: findings.some(isBlocking), reviewNote: REVIEW_NOTE,
    };
  };

  const raw = String(text ?? '').trim();
  if (!raw) return { ...finish(null, false), empty: true };

  // 1. Syntax
  const { body, extracted } = extractScript(raw);
  if (extracted) add('script-extracted', 'info', 'syntax', M.scriptExtracted(), null);
  let o: unknown;
  try {
    o = JSON.parse(body);
  } catch (e) {
    const tc = /,\s*[}\]]/.test(body);
    add('json-invalid', 'critical', 'syntax',
      tc ? M.jsonTrailingComma() : M.jsonInvalid((e as Error).message),
      null, tc ? { label: 'Remove trailing commas', op: { kind: 'removeTrailingCommas' } } : undefined);
    return finish(null, true);
  }
  if (Array.isArray(o)) add('top-array', 'low', 'syntax', M.topArray(), null);
  const root = (Array.isArray(o) ? o[0] : o) as JsonObj | undefined;
  const rootPath: Path = Array.isArray(o) ? [0] : [];
  const c = root?.['@context'];
  if (!root || c == null) add('context-missing', 'high', 'syntax', M.contextMissing(), rootPath, { label: 'Add "@context": "https://schema.org"', op: { kind: 'addContext' } });
  else if (typeof c !== 'string' || !/^https?:\/\/schema\.org\/?$/.test(c)) add('context-other', 'medium', 'syntax', M.contextOther(short(JSON.stringify(c), 60)), [...rootPath, '@context']);
  else if (c.startsWith('http:')) add('context-http', 'low', 'syntax', M.contextHttp(), [...rootPath, '@context'], { label: 'Use https', op: { kind: 'set', path: [...rootPath, '@context'], value: 'https://schema.org' } });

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
        add('type-unknown', 'high', 'vocabulary', M.typeUnknown(T), [...path, '@type']);
        continue;
      }
      const sup = supersededBy(T);
      if (sup) add('type-superseded', 'low', 'vocabulary', M.typeSuperseded(T, sup), [...path, '@type']);
      const allowed = propsFor(T);
      if (!allowed) add('vocab-not-loaded', 'info', 'vocabulary', M.vocabNotLoaded(T), path);
      else for (const k of keys) {
        if (!allowed.has(k))
          add('prop-not-allowed', 'high', 'vocabulary', M.propNotAllowed(k, T), [...path, k],
            { label: `Remove "${k}"`, op: { kind: 'remove', path: [...path, k] } });
        else if (supersededBy(k)) add('prop-superseded', 'low', 'vocabulary', M.propSuperseded(k, supersededBy(k)!, T), [...path, k]);
      }

      // 4. Google eligibility (never scored)
      const g = GOOGLE[T];
      if (g) {
        const miss = g.required.filter((r) => n[r] == null);
        if (miss.length) {
          const ev = miss.map((m) => pageEvidence(ctx, `${T}.${m}`));
          const canFix = ev.every(Boolean);
          add('google-required', 'high', 'google', M.googleRequired(T, miss, g.feature), path,
            canFix ? { label: `Add ${miss.join(', ')} from page evidence`, op: { kind: 'setMany', path, values: Object.fromEntries(miss.map((m, i) => [m, ev[i]!.value])) } } : undefined,
            M.googleWhy(canFix));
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
          add('repo-required', 'high', 'repository', M.repoRequired(T, miss), path,
            canFix ? { label: `Add ${miss.join(', ')} from the page`, op: { kind: 'setMany', path, values: Object.fromEntries(miss.map((m, i) => [m, ev[i]!.value])) } } : undefined,
            M.repoRequiredWhy(canFix ? ev.map((e) => e!.value) : null));
        }
      }

      // 5. Pharma: Product/Offer on prescription-medicine pages (Q4: critical, blocks)
      if ((T === 'Product' || T === 'Offer') && rxPage)
        add('rx-commercial', 'critical', 'pharma', M.rxCommercial(T, ctx!.pageType), path,
          path.length ? { label: `Remove ${T}`, op: { kind: 'remove', path } } : undefined);
      // Approval-type entity (C5)
      if (APPROVAL_TYPES.has(T) && keys.length) {
        const ev = Object.entries(ctx?.evidence ?? {}).some(([k, e]) => k.startsWith(`${T}.`) && (e.source === 'detected' || e.source === 'approved'));
        if (ev) add('approval-entity', 'info', 'pharma', M.approvalEntityEvidenced(T), path);
        else add('approval-entity', 'critical', 'pharma', M.approvalEntityUnsupported(T), path,
          path.length ? { label: `Remove ${T}`, op: { kind: 'remove', path } } : undefined);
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
        // An approved source clears the gate; visible text without approval is Blocked until MLR approves it.
        if (ev?.source === 'approved') { /* approved label text: nothing to flag */ }
        else if (ev) add('gated-evidenced', 'info', 'pharma', M.gatedEvidenced(k, primary!), kp);
        else {
          criticalOnValue = true;
          add('gated-unsupported', 'critical', 'pharma', M.gatedUnsupported(k, primary ?? 'this entity'), kp,
            { label: `Remove unsupported "${k}"`, op: { kind: 'remove', path: kp } });
        }
      }
      if (k === 'pregnancyCategory') add('pregnancy-category', 'medium', 'pharma', M.pregnancyCategory(primary ?? 'this entity'), kp);
      if (k === 'recognizingAuthority' && typeof v === 'string')
        add('recognizing-authority', 'medium', 'relationships', M.recognizingAuthority(primary ?? 'this entity', v), kp,
          { label: 'Remove recognizingAuthority', op: { kind: 'remove', path: kp } });
      if (ENTITY_RANGE[k] && typeof v === 'string' && (v.length > 40 || /[.!?]\s|\b(intended|only|this site)\b/i.test(v)))
        add('value-type', 'medium', 'vocabulary', M.valueType(k, primary ?? 'this entity', ENTITY_RANGE[k], v), kp);
      if (k === 'manufacturer' && typeof v === 'string')
        add('manufacturer-text', 'medium', 'relationships', M.manufacturerText(primary ?? 'this entity'), kp,
          org ? { label: 'Link to Organization @id', op: { kind: 'set', path: kp, value: { '@id': org } } } : undefined);

      for (const s of strings) {
        if (URL_PROPS.has(k) && !/^https?:\/\//.test(s)) add('url-relative', 'medium', 'vocabulary', M.urlRelative(k, primary ?? 'this entity'), kp);
        if (DATE_PROPS.has(k) && !/^\d{4}-\d{2}-\d{2}/.test(s)) add('date-format', 'medium', 'vocabulary', M.dateFormat(k, primary ?? 'this entity'), kp);
        if (k === 'duration' && !/^P/.test(s)) add('duration-format', 'medium', 'vocabulary', M.durationFormat(primary ?? 'this entity'), kp);
        const allowedEnum = ENUM_PROPS[k];
        if (allowedEnum && (k !== 'status' || STUDY_TYPES.has(primary ?? '')) && !allowedEnum.includes(stripSchema(s) as never))
          add('enum-value', 'medium', 'vocabulary', M.enumValue(k, primary ?? 'this entity', allowedEnum), kp);

        if (CLAIM_RE.test(s)) {
          criticalOnValue = true;
          const inQA = types.includes('Answer') || types.includes('Question');
          const qPath = types.includes('Answer') ? path.slice(0, -1) : path;
          add('claim', 'critical', 'pharma', M.claim(k, primary ?? 'this entity', s), kp,
            { label: inQA ? 'Remove this question' : `Remove "${k}"`, op: { kind: 'remove', path: inQA ? qPath : kp } });
        }
        if (!CLAIM_RE.test(s) && APPROVAL_CLAIM_RE.test(s))
          add('approval-claim', 'high', 'pharma', M.approvalClaim(k, primary ?? 'this entity', s), kp);
        if (corpus && k === 'description') {
          const named = [...s.matchAll(new RegExp(DISEASE_RE.source, 'gi'))].map((m) => nrm(m[0]));
          const unsupported = named.filter((d) => !corpusDiseases.has(d));
          if (unsupported.length) {
            criticalOnValue = true;
            add('off-label', 'critical', 'pharma', M.offLabel(primary ?? 'this entity', [...new Set(unsupported)], s), kp,
              { label: 'Remove description', op: { kind: 'remove', path: kp } });
          }
        }
        // 6. Content consistency (skipped where a critical finding already covers this value)
        if (criticalOnValue || !ctx) continue;
        const ev = primary ? ctx.evidence[`${primary}.${k}`] : undefined;
        if (ev && !isGated(primary!, k) && (ev.source === 'detected' || ev.source === 'approved') && nrm(stripSchema(ev.value)) !== nrm(stripSchema(s)) && !valuesAgree(stripSchema(ev.value), stripSchema(s))) {
          add('evidence-mismatch', 'medium', 'content', M.evidenceMismatch(k, primary!, s, ev.value, ev.selector), kp,
            { label: `Use the page value ("${short(ev.value, 40)}")`, op: { kind: 'set', path: kp, value: k === 'prescriptionStatus' ? `https://schema.org/${stripSchema(ev.value)}` : ev.value } });
        } else if (!ev && TEXT_PROPS.has(k) && s.length > 2 && !nrm(corpus).includes(nrm(s)) && !tokensIn(s.split(/\s+/).filter((w) => w.length > 3).join(' ') || s, corpus)) {
          if (types.includes('Question'))
            add('question-hidden', 'high', 'content', M.questionHidden(s), path,
              path.length ? { label: 'Remove hidden question', op: { kind: 'remove', path } } : undefined);
          else if (!types.includes('Answer'))
            add('text-not-visible', 'medium', 'content', M.textNotVisible(k, primary ?? 'this entity', s), kp);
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
        add('audience-conflict', 'high', 'content', M.audienceConflict(at), [...path, 'medicalAudience', 'audienceType'],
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
      add('id-conflict', 'high', 'relationships', M.idConflict(id, ds.length, [...names].join(' / ') || [...tys].join(' / ')), ds[1].path,
        ds.every((d) => d.path.length) ? { label: keep ? `Merge into one item ("${keep}")` : 'Merge into one item (keep the first name)', op: { kind: 'merge', paths: ds.map((d) => d.path) } } : undefined);
    } else add('id-duplicate', 'low', 'relationships', M.idDuplicate(id, ds.length), ds[1].path);
  }
  const refs = new Set(nodes.filter(({ n }) => isRef(n)).map(({ n }) => n['@id'] as string));
  const elsewhere = new Set(ctx?.siteIds ?? []);
  for (const r of refs) {
    if (defs.has(r)) continue;
    if (elsewhere.has(r)) add('ref-elsewhere', 'info', 'relationships', M.refElsewhere(r), null);
    else add('ref-dangling', 'medium', 'relationships', M.refDangling(r), null);
  }
  // Substance used for a marketed medicine (Repository rule: use Drug when a specific medicine is the main subject).
  const brandEv = ctx ? (pageEvidence(ctx, 'Drug.name')?.value ?? ctx.profile.brand) : undefined;
  for (const { n, path } of nodes) {
    if (!typesOf(n).includes('Substance') || typesOf(n).includes('Drug')) continue;
    const nm = typeof n.name === 'string' ? n.name : '';
    if (/[®™]/.test(nm) || (brandEv && nm && valuesAgree(nm.replace(/[®™]/g, ''), brandEv)) || (ctx && RX_PAGE_TYPES.has(ctx.pageType) && nm))
      add('substance-for-drug', 'high', 'repository', M.substanceForDrug(nm), [...path, '@type']);
  }
  // Library rules (docs/pharma-medical-schema-library.md, Part 1.2 and Part 4.4).
  const all = nodes.map(({ n }) => n);
  const hasType = (t: string) => all.some((n) => typesOf(n).includes(t));
  const filled = (n: JsonObj, k: string) => n[k] != null && n[k] !== '' && !(Array.isArray(n[k]) && !(n[k] as unknown[]).length);
  // R2 · RULE-FAIR-BALANCE: benefit (indication) needs risk on the same page.
  // Benefit: an indication, or a Drug.description that states the approved use.
  const benefit = nodes.find(({ n }) => filled(n, 'indication') || typesOf(n).includes('ApprovedIndication')
    || (typesOf(n).includes('Drug') && typeof n.description === 'string' && /\b(?:used (?:to|for|along with|with)|indicated (?:for|to|in)|approved (?:for|to))\b/i.test(n.description)));
  const risk = all.some((n) => ['warning', 'contraindication', 'adverseOutcome', 'seriousAdverseOutcome'].some((k) => filled(n, k))) || hasType('MedicalContraindication');
  if (benefit && !risk)
    add('fair-balance', 'critical', 'pharma', M.fairBalance(), benefit.path);
  // R6 · RULE-NO-RATING-RX: no Review / AggregateRating on a prescription Drug.
  const rxDrug = (n: JsonObj) => typesOf(n).includes('Drug') && (/PrescriptionOnly/.test(String(n.prescriptionStatus ?? '')) || rxPage);
  for (const { n, path } of nodes) {
    if (!rxDrug(n)) continue;
    for (const k of ['review', 'aggregateRating']) if (n[k] != null)
      add('rx-rating', 'critical', 'pharma', M.rxRatingProp(k), [...path, k], { label: `Remove ${k}`, op: { kind: 'remove', path: [...path, k] } });
  }
  if (rxPage || all.some((n) => typesOf(n).includes('Drug') && /PrescriptionOnly/.test(String(n.prescriptionStatus ?? ''))))
    for (const { n, path } of nodes) if (path.length && (typesOf(n).includes('Review') || typesOf(n).includes('AggregateRating')) && !path.includes('review') && !path.includes('aggregateRating'))
      add('rx-rating', 'critical', 'pharma', M.rxRatingNode(typesOf(n)[0]), path, { label: `Remove ${typesOf(n)[0]}`, op: { kind: 'remove', path } });
  // R4 · RULE-NO-PRODUCT: no Drug node on an unbranded disease page (no brand visible).
  if (ctx && ctx.pageType === 'Disease education' && !ctx.profile.brand && !ctx.evidence['Drug.name'] && !/[®™]/.test(`${ctx.title} ${ctx.h1}`))
    for (const { n, path } of nodes) if (typesOf(n).includes('Drug') && typeof n.name === 'string' && !nrm(`${ctx.text} ${ctx.title} ${ctx.h1}`).includes(nrm(n.name)))
      add('unbranded-drug', 'critical', 'pharma', M.unbrandedDrug(n.name), path, path.length ? { label: 'Remove Drug', op: { kind: 'remove', path } } : undefined);
  // R9 · RULE-AE-CONTACT: an AE reporting line on the page belongs on the Organization.
  const aeLine = ctx?.evidence['ContactPoint.telephone'];
  if (aeLine && hasType('Organization') && !all.some((n) => typesOf(n).includes('ContactPoint') && /adverse|safety|side effect/i.test(String(n.contactType ?? ''))))
    add('ae-contact', 'medium', 'repository', M.aeContact(aeLine.value), null);

  // Unlinked entities: several top-level nodes with no @id and nothing linking them.
  const topList = topNodes(o).filter((n) => Object.keys(n).some((k) => !k.startsWith('@')));
  const linkProps = ['mainEntity', 'about', 'isPartOf', 'publisher', 'manufacturer', 'mainEntityOfPage', 'medicalAudience', 'breadcrumb', 'author', 'reviewedBy', 'subjectOf'];
  if (topList.length > 1) {
    const noId = topList.filter((n) => !n['@id']);
    const linked = topList.some((n) => linkProps.some((k) => n[k] != null && typeof n[k] === 'object'));
    if (noId.length > 1 && !linked)
      add('entities-unlinked', 'medium', 'relationships', M.entitiesUnlinked(topList.length, topList.map((n) => typesOf(n)[0]), noId.length === topList.length), null);
  }
  const pageNode = topList.find((n) => typesOf(n).some((t) => ['MedicalWebPage', 'WebPage', 'AboutPage', 'CollectionPage'].includes(t)));
  const subject = topList.find((n) => typesOf(n).some((t) => ['Drug', 'Substance', 'MedicalCondition', 'MedicalTrial'].includes(t)));
  if (pageNode && subject && !pageNode.mainEntity && !pageNode.about)
    add('page-no-main-entity', 'medium', 'relationships', M.pageNoMainEntity(typesOf(pageNode)[0], typesOf(subject)[0]), null);
  topNodes(o).forEach((n, i) => {
    if (typesOf(n).includes('MedicalAudience') && !Array.isArray(o) && !Array.isArray((o as JsonObj)['@graph'])) return; // root node: nothing to attach to
    if (typesOf(n).includes('MedicalAudience'))
      add('audience-standalone', 'medium', 'relationships', M.audienceStandalone(), Array.isArray(o) ? [i] : ['@graph', i], undefined,
        'An audience on its own says nothing about which page it applies to.');
  });
  const byType = new Map<string, JsonObj[]>();
  for (const n of topList) if (!n['@id']) { const t = typesOf(n)[0]; if (t) byType.set(t, [...(byType.get(t) ?? []), n]); }
  for (const [t, ns] of byType) if (ns.length > 1 && !['ListItem', 'Question'].includes(t))
    add('duplicate-entity', 'medium', 'relationships', M.duplicateEntity(ns.length, t, ns.map((n) => short(String(n.name ?? '?'), 30)).join(' / ')), null);

  const looseOrgs = new Set(nodes.filter(({ n }) => !n['@id'] && typesOf(n).includes('Organization') && n.name).map(({ n }) => nrm(n.name)));
  if (looseOrgs.size > 1) add('orgs-unlinked', 'medium', 'relationships', M.orgsUnlinked(), null);

  return finish(o, false);
}
