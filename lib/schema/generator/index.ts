// Evidence-backed JSON-LD generator (generator skill). Deterministic; never invents values.
import { fieldsFor, isGated, isPageType, requiredFor, type Field } from '../repository.config';
import { RECOMMEND, type PageType } from '../pageTypes';
import { drugId, nodeId, orgId, pageId, siteId } from '../ids';
import { splitList, valuesAgree } from '../text';
import type { PageContext } from '../types';
import { nodesOf, typesOf, type JsonObj } from '../jsonld';

export type RowState = 'Detected' | 'Pre-filled' | 'Approved' | 'Approval required' | 'Edited' | 'Empty';
export type FieldRow = { type: string; prop: string; kind: Field['kind']; value: string; state: RowState; source: string; detectedValue?: string; section?: string };
export type Recommendation = { type: string; role: 'primary' | 'supporting'; label: 'Missing · recommended' | 'Present · valid' | 'Present · needs correction' };
export type GenerateResult = {
  json: string; graph: JsonObj[]; types: string[]; rows: FieldRow[];
  missingRequired: { type: string; props: string[] }[]; notRecommended: string[]; recommendations: Recommendation[];
  breadcrumbNote: string | null;
  reviewNote: string;
};

const ALWAYS = new Set(['Organization', 'WebSite', 'BreadcrumbList', 'FAQPage']);
const S = (v: string) => `https://schema.org/${v.replace(/^https?:\/\/schema\.org\//, '')}`;

/** Types recommended on any page that shows their content (visible Q&A, video, reviewer, label links, ISI, AE line). */
const CONTENT_TYPES = ['MedicalTherapy', 'FAQPage', 'VideoObject', 'DigitalDocument', 'Person', 'ContactPoint', 'BreadcrumbList'];
const DRUG_LINKED = new Set(['MedicalTherapy', 'DigitalDocument']);

/** Recommended types for the page: primary always; supporting only when evidenced. */
export function recommend(ctx: PageContext): { primary: string[]; supporting: string[] } {
  const rec = RECOMMEND[(ctx.pageType as PageType)] ?? RECOMMEND.Other;
  // Library H2: FAQPage only for Q&A visible on the page (the page-node defaults are not evidence of a FAQ).
  const has = (t: string) => (t === 'FAQPage' ? ctx.faq.length > 0 : t === 'Brand' ? ctx.evidence['Drug.name']?.source === 'detected' : Object.keys(ctx.evidence).some((k) => k.startsWith(`${t}.`)) || (t === 'BreadcrumbList' && ctx.crumbs.length > 0) || (t === 'Organization' && !!ctx.profile.organisation));
  const primary = rec.primary.filter((t) => t !== 'FAQPage' || ctx.faq.length > 0 || ctx.pageType === 'FAQ');
  const supporting = rec.supporting.filter(has);
  // Content first (as in the prototype's per-page recommendations): any type the page visibly supports is
  // recommended, whatever its page type. Drug-related types are never added to an unbranded disease page (R4).
  const unbranded = ctx.pageType === 'Disease education' && !ctx.profile.brand && !ctx.evidence['Drug.name'];
  for (const t of CONTENT_TYPES) {
    if (primary.includes(t) || supporting.includes(t) || !has(t)) continue;
    if (unbranded && DRUG_LINKED.has(t)) continue;
    if (t === 'Person' && !ctx.evidence['Person.name']) continue;
    supporting.push(t);
  }
  // Homepage: the site-wide WebSite entity belongs here (counted once for the domain).
  let home = false; try { home = new URL(ctx.url).pathname.replace(/\/$/, '') === ''; } catch { /* no URL in context */ }
  if (home && !primary.includes('WebSite') && !supporting.includes('WebSite')) supporting.push('WebSite');
  return { primary, supporting };
}

/** Fill fields with precedence: detected → page defaults → approved profile → gated (approved only) → empty. */
export function fieldRows(ctx: PageContext, types: string[], edits: Record<string, string> = {}): FieldRow[] {
  const rows: FieldRow[] = [];
  for (const t of types) {
    for (const f of fieldsFor(t)) {
      const key = `${t}.${f.prop}`;
      // Older crawls kept the approved use under ApprovedIndication.name; it now fills Drug.description.
      const e = ctx.evidence[key] ?? (key === 'Drug.description' ? ctx.evidence['ApprovedIndication.name'] : undefined);
      const gated = f.kind === 'gated' || isGated(t, f.prop);
      let row: FieldRow;
      if (gated) {
        row = e?.source === 'approved'
          ? { type: t, prop: f.prop, kind: f.kind, value: e.value, state: 'Approved', source: e.selector, section: e.section }
          : { type: t, prop: f.prop, kind: f.kind, value: '', state: e ? 'Approval required' : 'Empty', source: e ? e.selector : '', detectedValue: e?.value, section: e?.section };
      } else if (e && (e.source === 'detected' || e.source === 'approved')) row = { type: t, prop: f.prop, kind: f.kind, value: e.value, state: 'Detected', source: e.selector };
      else if (e && e.source === 'profile') row = { type: t, prop: f.prop, kind: f.kind, value: e.value, state: 'Pre-filled', source: e.selector };
      else row = { type: t, prop: f.prop, kind: f.kind, value: '', state: 'Empty', source: '' };
      if (key in edits && !gated) row = { ...row, value: edits[key], state: 'Edited', detectedValue: row.value };
      rows.push(row);
    }
  }
  return rows;
}

export function strip<T>(x: T): T {
  if (Array.isArray(x)) return x.map(strip).filter((v) => v != null && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v as object).length)) as T;
  if (x && typeof x === 'object') {
    const o: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x)) {
      const s = strip(v);
      if (s == null || s === '' || (Array.isArray(s) && !s.length) || (typeof s === 'object' && !Array.isArray(s) && !Object.keys(s as object).length)) continue;
      o[k] = s;
    }
    return o as T;
  }
  return x;
}

export function buildGraph(ctx: PageContext, types: string[], rows: FieldRow[]): JsonObj[] {
  const val = (t: string, p: string) => rows.find((r) => r.type === t && r.prop === p)?.value || '';
  const evidenced = (t: string) => rows.some((r) => r.type === t && r.value && r.state !== 'Pre-filled') || ALWAYS.has(t) || isPageType(t);
  const has = (t: string) => types.includes(t) && evidenced(t);
  const url = ctx.url.replace(/#.*$/, '');
  const ORG = orgId(ctx.origin), SITE = siteId(ctx.origin);
  const DRUG = drugId(ctx.productUrl ?? (ctx.pageType === 'Branded medicine' ? url : `${ctx.origin}/`));
  const isHome = new URL(url).pathname.replace(/\/$/, '') === '';
  const g: JsonObj[] = [];

  const pt = types.find(isPageType) ?? null;
  let page: JsonObj | null = null;
  if (pt) {
    // inLanguage only from the page's <html lang>; publisher and isPartOf link the site entities by @id.
    page = { '@type': pt, '@id': pageId(url), name: val(pt, 'name'), url: val(pt, 'url') || url, inLanguage: val(pt, 'inLanguage'), isPartOf: { '@id': SITE }, publisher: { '@id': ORG } };
    if (pt === 'MedicalWebPage') {
      const aud = val('MedicalWebPage', 'medicalAudience');
      if (aud) page.medicalAudience = { '@type': 'MedicalAudience', audienceType: aud };
      page.lastReviewed = val('MedicalWebPage', 'lastReviewed');
      if (val('MedicalWebPage', 'reviewedBy')) page.reviewedBy = { '@id': nodeId(url, 'reviewer') };
    }
    g.push(page);
  }
  g.push({ '@type': 'WebSite', '@id': SITE, name: val('WebSite', 'name'), url: val('WebSite', 'url') || `${ctx.origin}/`, publisher: { '@id': ORG } });
  const org: JsonObj = { '@type': 'Organization', '@id': ORG, name: val('Organization', 'name') };
  for (const k of ['legalName', 'url', 'logo']) org[k] = val('Organization', k);
  if (val('Organization', 'sameAs')) org.sameAs = splitList(val('Organization', 'sameAs'));
  g.push(org);

  let drug: JsonObj | null = null;
  if (has('Drug')) {
    drug = { '@type': 'Drug', '@id': DRUG };
    // description = the approved use, word for word: Restricted, so it is empty here until MLR approval is recorded.
    for (const k of ['name', 'proprietaryName', 'nonProprietaryName', 'activeIngredient', 'dosageForm', 'administrationRoute', 'description', 'doseSchedule', 'warning', 'legalStatus']) drug[k] = val('Drug', k);
    if (val('Drug', 'prescriptionStatus')) drug.prescriptionStatus = S(val('Drug', 'prescriptionStatus'));
    drug.manufacturer = { '@id': ORG };
    // A brand shown on the page with ®/™ (or the approved profile) is a proprietary product; Brand is its own item.
    const nameEv = ctx.evidence['Drug.name'];
    if (nameEv && (ctx.profile.brand || /®|™|Brand mark/.test(`${nameEv.note ?? ''} ${ctx.title} ${ctx.h1}`))) drug.isProprietary = true;
    if (types.includes('Brand') && nameEv?.source === 'detected') {
      g.push({ '@type': 'Brand', '@id': nodeId(`${ctx.origin}/`, 'brand'), name: nameEv.value });
      drug.brand = { '@id': nodeId(`${ctx.origin}/`, 'brand') };
    }
    if (val('DigitalDocument', 'url')) drug.prescribingInfo = val('DigitalDocument', 'url');
    const str = val('DrugStrength', 'strengthValue');
    if (types.includes('DrugStrength') && str) {
      drug.availableStrength = splitList(str).map((s) => {
        const m = s.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Zµ]+)?/);
        return m ? { '@type': 'DrugStrength', strengthValue: Number(m[1]), strengthUnit: m[2] || val('DrugStrength', 'strengthUnit'), activeIngredient: val('Drug', 'activeIngredient') } : null;
      }).filter(Boolean);
    }
    g.push(drug);
    if (page) page.mainEntity = { '@id': DRUG };
  }
  if (has('MedicalCondition') && val('MedicalCondition', 'name')) {
    const c: JsonObj = { '@type': 'MedicalCondition', '@id': nodeId(url, 'condition'), name: val('MedicalCondition', 'name'), alternateName: val('MedicalCondition', 'alternateName') };
    const list = (p: string, t: string) => splitList(val('MedicalCondition', p)).map((name) => ({ '@type': t, name }));
    c.riskFactor = list('riskFactor', 'MedicalRiskFactor');
    c.signOrSymptom = list('signOrSymptom', 'MedicalSignOrSymptom');
    if (val('MedicalCondition', 'typicalTest')) c.typicalTest = { '@type': 'MedicalTest', name: val('MedicalCondition', 'typicalTest') };
    c.possibleTreatment = val('MedicalCondition', 'possibleTreatment');
    g.push(c);
    if (page) { if (drug) page.about = { '@id': c['@id'] }; else page.mainEntity = { '@id': c['@id'] }; }
  }
  for (const T of ['MedicalTrial', 'MedicalStudy', 'MedicalObservationalStudy']) {
    if (!has(T)) continue;
    const s: JsonObj = { '@type': T, '@id': nodeId(url, 'study'), name: val(T, 'name'), identifier: val(T, 'identifier') };
    if (val(T, 'trialDesign')) s.trialDesign = splitList(val(T, 'trialDesign')).map(S);
    if (val(T, 'status')) s.status = S(val(T, 'status'));
    if (val(T, 'healthCondition')) s.healthCondition = { '@type': 'MedicalCondition', name: val(T, 'healthCondition') };
    const sp = val(T, 'sponsor');
    if (sp) s.sponsor = org.name && valuesAgree(sp, String(org.name)) ? { '@id': ORG } : { '@type': 'Organization', name: sp };
    if (drug) s.studySubject = { '@id': DRUG };
    g.push(s);
    if (page) page.about = page.about ? [page.about, { '@id': s['@id'] }] : { '@id': s['@id'] };
  }
  if (has('VideoObject')) {
    const v: JsonObj = { '@type': 'VideoObject', '@id': nodeId(url, 'video') };
    for (const k of ['name', 'description', 'thumbnailUrl', 'uploadDate', 'duration', 'contentUrl', 'embedUrl']) v[k] = val('VideoObject', k);
    v.publisher = { '@id': ORG };
    g.push(v);
    if (page && !page.mainEntity) page.mainEntity = { '@id': v['@id'] };
  }
  // Library C2: MedicalTherapy wrapper linked to the Drug; output only once an MLR-approved value exists.
  if (has('MedicalTherapy') && rows.some((r) => r.type === 'MedicalTherapy' && r.state === 'Approved')) {
    const t: JsonObj = { '@type': 'MedicalTherapy', '@id': nodeId(url, 'therapy'), name: val('MedicalTherapy', 'name') };
    const RANGE: Record<string, string> = { contraindication: 'MedicalContraindication', seriousAdverseOutcome: 'MedicalEntity', adverseOutcome: 'MedicalEntity' };
    for (const k of Object.keys(RANGE)) if (val('MedicalTherapy', k)) t[k] = { '@type': RANGE[k], name: val('MedicalTherapy', k) };
    if (drug) t.drug = { '@id': DRUG };
    g.push(t);
  }
  // Library H7: label document (PI / Medication Guide) about the Drug.
  if (has('DigitalDocument') && val('DigitalDocument', 'url')) {
    const d: JsonObj = { '@type': 'DigitalDocument', '@id': nodeId(val('DigitalDocument', 'url'), 'document'), name: val('DigitalDocument', 'name'), url: val('DigitalDocument', 'url'), encodingFormat: val('DigitalDocument', 'encodingFormat'), publisher: { '@id': ORG } };
    if (drug) { d.about = { '@id': DRUG }; drug.subjectOf = { '@id': d['@id'] }; }
    g.push(d);
  }
  // Library Part 21: savings / support programme as a Service provided by the Organization (never Offer).
  if (has('Service') && val('Service', 'name')) {
    const sv: JsonObj = { '@type': 'Service', '@id': nodeId(url, 'service'), name: val('Service', 'name'), serviceType: val('Service', 'serviceType'), url: val('Service', 'url'), provider: { '@id': ORG } };
    g.push(sv);
    if (page && !page.mainEntity) page.mainEntity = { '@id': sv['@id'] };
  }
  // Library A2 / R9: AE reporting line as a ContactPoint on the Organization.
  if (has('ContactPoint') && val('ContactPoint', 'telephone')) {
    org.contactPoint = { '@type': 'ContactPoint', contactType: val('ContactPoint', 'contactType'), telephone: val('ContactPoint', 'telephone'), url: val('ContactPoint', 'url'), areaServed: val('ContactPoint', 'areaServed') };
  }
  const reviewer = val('MedicalWebPage', 'reviewedBy');
  const personName = val('Person', 'name') || reviewer;
  if ((has('Person') || reviewer) && personName) {
    g.push({ '@type': 'Person', '@id': nodeId(url, reviewer ? 'reviewer' : 'person'), name: personName, jobTitle: val('Person', 'jobTitle'), worksFor: ctx.pageType === 'About' ? { '@id': ORG } : undefined });
  }
  if (types.includes('FAQPage') && ctx.faq.length) {
    const faqNode: JsonObj = pt === 'FAQPage' && page ? page : { '@type': 'FAQPage', '@id': nodeId(url, 'faq'), name: val('FAQPage', 'name'), url };
    faqNode.mainEntity = ctx.faq.map((q) => ({ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: q.a } }));
    if (faqNode !== page) g.push(faqNode);
  }
  // BreadcrumbList only from a visible breadcrumb trail (never built from the URL or a headline).
  if (types.includes('BreadcrumbList') && !isHome && ctx.crumbs.length >= 2) {
    const bl = { '@type': 'BreadcrumbList', '@id': nodeId(url, 'breadcrumb'), itemListElement: ctx.crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.url })) };
    g.push(bl);
    if (page) page.breadcrumb = { '@id': bl['@id'] };
  }
  for (const t of types) {
    if (['Brand', 'MedicalTherapy', 'DigitalDocument', 'Service', 'ContactPoint', 'Drug', 'DrugStrength', 'MedicalCondition', 'MedicalTrial', 'MedicalStudy', 'MedicalObservationalStudy', 'VideoObject', 'Person', 'FAQPage', 'BreadcrumbList', 'Organization', 'WebSite'].includes(t) || isPageType(t) || !has(t)) continue;
    const n: JsonObj = { '@type': t, '@id': nodeId(url, t.toLowerCase()) };
    for (const f of fieldsFor(t)) n[f.prop] = val(t, f.prop);
    g.push(n);
  }
  // Drop entities left empty after stripping (never output empty entities).
  return strip(g).filter((n) => Object.keys(n).some((k) => !k.startsWith('@')));
}

export function generate(ctx: PageContext, opts: { types?: string[]; edits?: Record<string, string>; existingJsonld?: string } = {}): GenerateResult {
  const rec = recommend(ctx);
  let types = opts.types ?? [...new Set([...rec.primary, ...rec.supporting])];
  // In context: always add a page node, WebSite and Organization; BreadcrumbList only with a visible trail.
  const liveTypes = new Set<string>();
  try { if (opts.existingJsonld) nodesOf(JSON.parse(opts.existingJsonld)).forEach(({ n }) => typesOf(n).forEach((t) => liveTypes.add(t))); } catch { /* broken current schema */ }
  if (!types.some(isPageType)) types = [ctx.audience === 'General' && !liveTypes.has('MedicalWebPage') ? (ctx.pageType === 'About' ? 'AboutPage' : 'WebPage') : 'MedicalWebPage', ...types];
  // Never generate a less specific page type than the current schema (e.g. WebPage where MedicalWebPage is live).
  if (liveTypes.has('MedicalWebPage') && types.includes('WebPage') && !types.includes('MedicalWebPage')) types = types.map((t) => (t === 'WebPage' ? 'MedicalWebPage' : t));
  for (const t of ['WebSite', 'Organization']) if (!types.includes(t)) types.push(t);
  if (!types.includes('BreadcrumbList') && ctx.crumbs.length >= 2 && new URL(ctx.url).pathname.replace(/\/$/, '') !== '') types.push('BreadcrumbList');
  // Never Product/Offer on an Rx page: the generator does not emit them at all.
  types = types.filter((t) => t !== 'Product' && t !== 'Offer');
  const rows = fieldRows(ctx, types, opts.edits);
  const graph = buildGraph(ctx, types, rows);
  const out = { '@context': 'https://schema.org', '@graph': graph };
  const missingRequired = graph.map((n) => {
    const t = typesOf(n)[0];
    return { type: t, props: requiredFor(t).filter((p) => n[p] == null && !(p === 'itemListElement' && t !== 'BreadcrumbList')) };
  }).filter((m) => m.props.length);

  // Recommendation labels against the current schema.
  const live = liveTypes;
  const recommendations: Recommendation[] = [
    ...rec.primary.map((type) => ({ type, role: 'primary' as const })), ...rec.supporting.map((type) => ({ type, role: 'supporting' as const })),
  ].map((r) => ({ ...r, label: live.has(r.type) ? 'Present · valid' : 'Missing · recommended' }));
  const notRecommended = [...live].filter((t) => t === 'Product' || t === 'Offer');
  const breadcrumbNote = ctx.crumbs.length >= 2 || new URL(ctx.url).pathname.replace(/\/$/, '') === '' ? null
    : 'BreadcrumbList not generated: the page shows no visible breadcrumb trail. Breadcrumb schema must describe a trail that users can see.';

  return {
    json: JSON.stringify(out, null, 2), graph, types, rows, missingRequired, notRecommended, recommendations, breadcrumbNote,
    reviewNote: 'Human review required. Draft only: validate, then send for analyst and MLR review. Gated values stay empty until approved.',
  };
}
