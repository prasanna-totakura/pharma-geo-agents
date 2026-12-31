// Evidence detectors: each value comes from visible content (with its selector) or the approved profile.
// Gated values (e.g. warnings) are recorded as detected for MLR review but never output until approved (C11).
import type { Evidence, Audience } from '../schema/types';
import type { PageType } from '../schema/pageTypes';
import type { Extracted, Segment } from './extract';
import { CONDITION_RE, DISEASE_RE } from '../schema/repository.config';
import { gatedValues } from './sections';

export type Profile = { brand?: string; molecule?: string; organisation?: string };
type Ev = Record<string, Evidence>;

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Full dates only (no guessing a missing day). */
export function isoDate(s: string): string | null {
  let m = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})\b/i);
  if (m) return `${m[3]}-${String(MONTHS.indexOf(m[1].toLowerCase()) + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  m = s.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/); // US m/d/yyyy
  if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return null;
}

/** "HIGH BAD CHOLESTEROL" → "High bad cholesterol"; keeps short acronyms such as LDL-C. */
const tidyCondition = (v: string) => v.split(/\s+/).map((w, i) => (/^[A-Z0-9-]{2,5}$/.test(w) && /[A-Z]/.test(w) && w.length <= 5 && !/^(HIGH|BAD)$/.test(w) ? w : i ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join(' ');

const find = (segs: Segment[], re: RegExp) => { for (const s of segs) { const m = s.text.match(re); if (m) return { m, s }; } return null; };

/** Brand from a ®/™ mark in the H1 or title when no profile is set. */
export function detectBrand(x: Extracted): { value: string; selector: string } | null {
  const h1 = x.segments.find((s) => s.tag === 'h1');
  for (const [txt, sel] of [[h1?.text ?? '', h1?.selector ?? 'h1'], [x.title, 'title']] as const) {
    const m = txt.match(/([A-Z][A-Za-z0-9-]{2,}(?:\s+[A-Z][A-Z0-9-]{2,})?)\s*[®™]/);
    if (m) return { value: m[1], selector: sel };
  }
  return null;
}

export function detectEvidence(url: string, origin: string, x: Extracted, pageType: PageType, audience: Audience, profile: Profile): Ev {
  const ev: Ev = {};
  const det = (k: string, value: string | undefined | null, selector: string, note?: string) => { if (value && value.trim()) ev[k] = { value: value.trim(), selector, source: 'detected', ...(note ? { note } : {}) }; };
  const pro = (k: string, value: string | undefined) => { if (value && !ev[k]) ev[k] = { value, selector: 'Approved brand profile', source: 'profile' }; };
  // The <title> is visible in the browser tab and search results: usable as evidence with selector "title".
  const segs = [...x.segments, { id: 's0', selector: 'title', text: x.title, tag: 'title' }];
  const pageUrl = x.canonical || url;
  const pageNodes = ['MedicalWebPage', 'WebPage', 'AboutPage', 'CollectionPage', 'FAQPage'];

  // Page node defaults: name = <title>, url = canonical.
  for (const t of pageNodes) { det(`${t}.name`, x.title, 'title'); det(`${t}.url`, pageUrl, x.canonical ? 'link[rel=canonical]' : 'Fetched URL'); }
  if (audience !== 'General') det('MedicalWebPage.medicalAudience', audience, 'Page audience signals');
  // inLanguage only from the page's own <html lang> attribute (never guessed from the market).
  if (x.lang && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/i.test(x.lang)) for (const t of pageNodes) det(`${t}.inLanguage`, x.lang, 'html[lang]');
  const rev = find(segs, /\b(?:last (?:medically )?reviewed|last updated|revised)\b[:\s]*([A-Za-z]+ \d{1,2},? \d{4}|\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})/i);
  if (rev) det('MedicalWebPage.lastReviewed', isoDate(rev.m[1]), rev.s.selector);
  const reviewer = find(segs, /\b(?:medically )?reviewed by:?\s+((?:Dr\.?\s+)?[A-Z][a-z]+(?:\s+[A-Z]\.?)?\s+[A-Z][a-z-]+(?:,\s*(?:MD|DO|PharmD|PhD|RN))?)/);
  if (reviewer) { det('MedicalWebPage.reviewedBy', reviewer.m[1], reviewer.s.selector); det('Person.name', reviewer.m[1], reviewer.s.selector); }

  // Organization / WebSite
  const copy = find([...segs].reverse(), /©\s*(?:\d{4}(?:\s*[-–]\s*\d{4})?\s*)?([A-Z][\w&.,' -]*?\b(?:Inc\.?|LLC|Ltd\.?|plc|AG|GmbH|S\.A\.|Corporation|Company|Co\.|N\.V\.|LP))/);
  if (copy) det('Organization.name', copy.m[1].replace(/[.,]$/, (c) => (c === '.' ? '.' : '')), copy.s.selector);
  pro('Organization.name', profile.organisation);
  det('Organization.url', `${origin}/`, 'Site origin');
  if (x.logo?.url) det('Organization.logo', x.logo.url, x.logo.selector);
  det('WebSite.url', `${origin}/`, 'Site origin');
  if (x.siteName) det('WebSite.name', x.siteName, 'meta[property=og:site_name]');
  pro('WebSite.name', profile.brand);

  // Drug
  const brand = profile.brand || detectBrand(x)?.value;
  const drugPage = ['Branded medicine', 'Prescribing information', 'Safety information', 'HCP resource', 'Clinical study', 'Savings / access'].includes(pageType);
  if (brand && drugPage) {
    const b = find(segs, new RegExp(`\\b${esc(brand)}\\b`, 'i'));
    if (b) det('Drug.name', brand, b.s.selector, profile.brand ? 'Matches approved brand' : 'Brand mark (®/™) on page');
    else pro('Drug.name', profile.brand);
    const gen = find(segs, new RegExp(`\\b${esc(brand)}\\s*[®™]?\\s*\\(([a-z][a-z -]{3,60}?)\\)\\s*(tablets?|capsules?|injection|oral suspension|oral solution|cream|gel|inhal\\w+|for injection)?`, 'i'));
    if (gen) {
      det('Drug.nonProprietaryName', gen.m[1], gen.s.selector);
      det('Drug.activeIngredient', gen.m[1], gen.s.selector);
      if (gen.m[2]) det('Drug.dosageForm', gen.m[2].replace(/s$/, '').replace(/^./, (c) => c.toUpperCase()), gen.s.selector);
    }
    if (profile.molecule) { pro('Drug.nonProprietaryName', profile.molecule); pro('Drug.activeIngredient', profile.molecule); }
    const rx = find(segs, /\b(prescription (?:medicine|medication|drug)|Rx only)\b/i);
    if (rx) det('Drug.prescriptionStatus', 'PrescriptionOnly', rx.s.selector);
    const strengths = find(segs, /\b(?:strengths?|available (?:as|in))\b[^.]{0,60}?((?:\d+(?:\.\d+)?\s*(?:mg|mcg|g|mL)\s*(?:,|;|and|or|\/)?\s*){2,})/i);
    if (strengths) det('DrugStrength.strengthValue', strengths.m[1].replace(/\s*(and|or|\/)\s*/g, ', ').replace(/[,;\s]+$/, ''), strengths.s.selector);
    // Gated: only from a clearly labelled section; recorded for MLR review, never output without approval.
    const gated = gatedValues(segs);
    for (const g of gated) if (!ev[g.key]) ev[g.key] = { value: g.value, selector: g.selector, source: 'detected', section: g.section, note: `Gated: needs MLR approval before output. From the section "${g.section}".` };
    // The approved use goes, word for word, into Drug.description (Restricted: needs MLR approval). Drug has no `indication` property.
    const use = gated.find((g) => g.key === 'ApprovedIndication.name');
    if (use && !ev['Drug.description']) ev['Drug.description'] = { value: use.value, selector: use.selector, source: 'detected', section: use.section, note: `Restricted: needs MLR approval before output. From the section "${use.section}".` };
    // Library C2: the MedicalTherapy wrapper carries the same label sections (benefit and risk together).
    // Values are copied as gated evidence only: never output until MLR approval.
    const toTherapy: Record<string, string> = { 'MedicalContraindication.name': 'contraindication', 'Drug.warning': 'seriousAdverseOutcome' };
    for (const g of gated) {
      const prop = toTherapy[g.key];
      if (prop && !ev[`MedicalTherapy.${prop}`]) ev[`MedicalTherapy.${prop}`] = { value: g.value, selector: g.selector, source: 'detected', section: g.section, note: `Gated: needs MLR approval before output. From the section "${g.section}".` };
    }
    // Name pattern from library C2 ("<Brand> therapy"): a label, never output on its own (no approved values yet).
    if (gated.some((g) => toTherapy[g.key]) && !ev['MedicalTherapy.name']) ev['MedicalTherapy.name'] = { value: `${brand} therapy`, selector: 'Library C2 name pattern (brand + "therapy")', source: 'profile' };
  }

  // Library H7: label documents linked from the page (PI, Medication Guide, IFU).
  // The Prescribing Information is the primary label document; otherwise the first one linked.
  const doc = (x.docLinks ?? []).find((d) => /prescribing information|summary of product characteristics|smpc/i.test(d.name)) ?? (x.docLinks ?? [])[0];
  if (doc && (drugPage || brand)) {
    det('DigitalDocument.name', doc.name, doc.selector);
    det('DigitalDocument.url', doc.url, doc.selector);
    if (/\.pdf(\?|$)/i.test(doc.url)) det('DigitalDocument.encodingFormat', 'application/pdf', doc.selector);
  }

  // Library A2 / R9: adverse event reporting line (the company's number, not the regulator's MedWatch line).
  const AE_RE = /\breport (?:negative |possible |suspected )?(?:side effects?|adverse (?:events?|reactions?))\b[^.]{0,160}?((?:1[-. ]?)?\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}|1-8\d\d-[A-Z0-9-]{7,9})/gi;
  let ae: { phone: string; selector: string } | null = null;
  for (const sg of segs) {
    for (const m of sg.text.matchAll(AE_RE)) if (!/FDA|MedWatch|1088|Yellow Card|MHRA/i.test(m[0])) { ae = { phone: m[1], selector: sg.selector }; break; }
    if (ae) break;
  }
  if (ae && (drugPage || brand)) {
    det('ContactPoint.telephone', ae.phone, ae.selector);
    det('ContactPoint.contactType', 'adverse event reporting', ae.selector, 'Library A2 contactType for an AE reporting line');
  }

  // Library Part 21: savings / patient-support programme → Service provided by the Organization.
  if (pageType === 'Savings / access' && x.h1) {
    det('Service.name', x.h1, 'h1');
    const kind = /co-?pay|savings?|afford|cost|financial/i.test(`${x.h1} ${url}`) ? 'Patient savings program' : /support|nurse|coach|access/i.test(`${x.h1} ${url}`) ? 'Patient support program' : '';
    if (kind) det('Service.serviceType', kind, /co-?pay|savings?|afford|cost|financial|support|nurse|coach|access/i.test(x.h1) ? 'h1' : 'Fetched URL');
    det('Service.url', pageUrl, x.canonical ? 'link[rel=canonical]' : 'Fetched URL');
  }

  // Condition / trial / video
  if (pageType === 'Disease education' || pageType === 'Branded medicine' || pageType === 'Clinical study') {
    const h = x.h1.match(/^(?:what is|understanding|about|living with)\s+(.+?)\??$/i);
    if (pageType === 'Disease education' && h) det('MedicalCondition.name', h[1], 'h1');
    else {
      // Branded medicine: only the <title> or H1 (what the page is about), never a passing mention.
      const pool = pageType === 'Branded medicine' ? segs.filter((s) => s.tag === 'title' || s.tag === 'h1') : segs.filter((s) => /^(h[1-3]|title)$/.test(s.tag));
      const d = find(pool, new RegExp(`${CONDITION_RE.source}|${DISEASE_RE.source}`, 'i'));
      if (d) det('MedicalCondition.name', tidyCondition(d.m[0]), d.s.selector);
      // Product page whose title/H1 names no condition: the condition named in the visible approved-use sentence.
      // Only the condition's name is taken (not the indication wording, which stays gated).
      const ind = ev['ApprovedIndication.name'];
      const cm = !ev['MedicalCondition.name'] && pageType === 'Branded medicine' && ind ? ind.value.match(CONDITION_RE) : null;
      if (cm) det('MedicalCondition.name', tidyCondition(cm[0].replace(/\s*\((?:[A-Z]{2,6})\)$/, '')), ind!.selector, `Named in the section "${ind!.section}"`);
    }
  }
  if (pageType === 'Clinical study') {
    const nct = find(segs, /\bNCT\d{8}\b/);
    if (nct) det('MedicalTrial.identifier', nct.m[0], nct.s.selector);
    det('MedicalTrial.name', x.h1, 'h1');
  }
  const video = x.iframes.find((f) => /youtube\.com|youtube-nocookie\.com|player\.vimeo\.com|wistia|brightcove/.test(f.src));
  if (video) { det('VideoObject.embedUrl', video.src, video.selector); det('VideoObject.name', video.title || (pageType === 'Video' ? x.h1 : ''), video.title ? video.selector : 'h1'); }

  return ev;
}
