// Rule-based page classification (deterministic). The optional LLM may only suggest a type for "Other".
// Signal order (strongest first): existing JSON-LD types and medicalAudience → brand name / INN in <title> or H1
// → Important Safety Information → URL path patterns → HCP gate banner text. Hidden modals and "leaving this
// site / HCP site" interstitials are removed during extraction and are never a signal.
import type { Audience } from '../schema/types';
import type { PageType } from '../schema/pageTypes';
import type { Extracted } from './extract';
import { CONDITION_RE } from '../schema/repository.config';

/** Real HCP gate / banner wording (not "visit our HCP site" links or exit interstitials). */
const HCP_RE = /\b((this (site|website|page|information) is )?intended (only )?for (u\.s\. )?health ?care professionals|for (u\.s\. )?health ?care professionals only|hcp site)\b/i;
const ISI_RE = /\bimportant safety information\b/i;
const RX_RE = /\b(prescription (medicine|medication|drug)|rx only)\b/i;
/** "Brand® (inn)" or "BRAND™" in a title or heading. */
const BRAND_MARK_RE = /([A-Z][A-Za-z0-9-]{2,}(?:\s+[A-Z][A-Z0-9-]{2,})?)\s*[®™]/;
const BRAND_INN_RE = /\b([A-Z][A-Za-z0-9-]{2,})\s*[®™]?\s*\(([a-z][a-z -]{3,80}?)\)/;

type Input = Pick<Extracted, 'title' | 'h1' | 'text' | 'faq' | 'iframes'> & Partial<Pick<Extracted, 'jsonld' | 'h1s'>>;
export type Classification = { pageType: PageType; audience: Audience; reason: string; signals: string[] };

/** Types and audience declared in the page's own JSON-LD (all blocks). */
export function markupSignals(blocks: string[] = []) {
  const types = new Set<string>(); let audience: Audience | null = null;
  const walk = (x: unknown) => {
    if (Array.isArray(x)) return x.forEach(walk);
    if (!x || typeof x !== 'object') return;
    const o = x as Record<string, unknown>;
    for (const t of ([] as unknown[]).concat(o['@type'] ?? [])) types.add(String(t).replace(/^https?:\/\/schema\.org\//, ''));
    const at = o.audienceType ?? (o.medicalAudience && typeof o.medicalAudience === 'object' ? (o.medicalAudience as Record<string, unknown>).audienceType : undefined);
    if (typeof at === 'string' && !audience) { const v = at.replace(/^https?:\/\/schema\.org\//, ''); if (/clinician|physician|professional|hcp/i.test(v)) audience = 'Clinician'; else if (/patient/i.test(v)) audience = 'Patient'; }
    for (const k of Object.keys(o)) if (k !== '@context') walk(o[k]);
  };
  for (const b of blocks) { try { walk(JSON.parse(b)); } catch { /* unparseable block: no signal */ } }
  return { types, audience: audience as Audience | null };
}

export function classify(url: string, x: Input, profileBrand?: string): Classification {
  const path = new URL(url).pathname.toLowerCase();
  const isHome = path === '/' || path === '';
  const head = `${x.title} ${x.h1}`;
  const headL = head.toLowerCase();
  const t = x.text.slice(0, 20_000);
  const m = markupSignals(x.jsonld);
  const signals: string[] = [];

  // Brand / INN in the title or H1.
  const inn = head.match(BRAND_INN_RE);
  const mark = head.match(BRAND_MARK_RE);
  const brand = profileBrand?.toLowerCase();
  const brandInHead = !!(inn || mark || (brand && headL.includes(brand)));
  if (inn) signals.push(`Title or H1 names ${inn[1]} (${inn[2]})`);
  else if (mark) signals.push(`Title or H1 names the brand ${mark[0].trim()}`);
  else if (brand && headL.includes(brand)) signals.push(`Title or H1 names the brand ${profileBrand}`);
  const isi = ISI_RE.test(t);
  if (isi) signals.push('Important Safety Information section present');
  const rx = isi || RX_RE.test(t);
  const drugMarkup = m.types.has('Drug') || m.types.has('Substance');
  if (m.types.size) signals.push(`Existing markup: ${[...m.types].slice(0, 6).join(', ')}`);
  const hcpPath = /\/(hcp|health-?care-?professionals?|professionals?)(\/|$)/.test(path);
  const hcpBanner = HCP_RE.test(t.slice(0, 6000)) || HCP_RE.test(head);
  const hcp = m.audience ? m.audience === 'Clinician' : hcpPath || hcpBanner;
  if (m.audience) signals.push(`Markup audienceType: ${m.audience}`);
  else if (hcpPath) signals.push('HCP URL path');
  else if (hcpBanner) signals.push('HCP gate banner text');
  const pharmaSite = rx || brandInHead || drugMarkup;
  const audienceFor = (pt: PageType): Audience => (m.audience ?? (hcp ? 'Clinician' : ['Corporate homepage', 'About', 'Other'].includes(pt) ? 'General' : 'Patient'));
  const r = (pageType: PageType, reason: string): Classification => ({ pageType, audience: audienceFor(pageType), reason: [reason, ...signals.filter((s) => !reason.includes(s))].join('; '), signals });

  const cond = `${path.replace(/[-_/]/g, ' ')} ${x.title}`.match(CONDITION_RE);
  if (/prescribing-?information|\/pi(\/|$|\.)|full-prescribing|\/label(\/|$)/.test(path) || /prescribing information/.test(headL)) return r('Prescribing information', 'URL or title mentions prescribing information');
  if (/\/(safety|isi|side-?effects?)(\/|$|-)/.test(path) || /^important safety information/.test(x.h1.toLowerCase())) return r('Safety information', 'URL or H1 is about safety information / side effects');
  if (/\/(sav(e|ings)|co-?pay|[a-z-]*support|access|afford|cost|financial)(\/|$|-)/.test(path) || /\b(savings|co-?pay card)\b/.test(headL)) return r('Savings / access', 'URL or title is about savings, cost or access');
  // A title naming brand + INN is a product page, even when it also carries trial results or FAQ markup.
  const titleInn = x.title.match(BRAND_INN_RE);
  if (titleInn && path !== '/' && !/clinical-?(trial|stud)|\/stud(y|ies)(\/|$)|\/trials?(\/|$)|\/faqs?(\/|$)/.test(path)) return r('Branded medicine', `Page title names ${titleInn[1]} (${titleInn[2]}): product page for a prescription medicine`);
  if (/clinical-?(trial|stud)|\/stud(y|ies)(\/|$)|\/trials?(\/|$)/.test(path) || m.types.has('MedicalTrial') || /\bNCT\d{8}\b/.test(t)) return r('Clinical study', 'Clinical trial URL, MedicalTrial markup or NCT identifier');
  if (hcp && /dos(e|ing)|administration/.test(`${path} ${headL}`)) return r('HCP resource', 'HCP page about dosing');
  if (/\/faqs?(\/|$)|frequently-asked/.test(path) || /\b(faq|frequently asked)\b/.test(headL) || m.types.has('FAQPage')) return r('FAQ', 'FAQ URL, title or FAQPage markup');
  if (/\/videos?(\/|$)/.test(path)) return r('Video', 'Video URL');
  if (/\/(about|about-us|leadership|our-company|who-we-are)(\/|$)/.test(path)) return r('About', 'About / leadership URL');
  if (/\/(conditions?|diseases?|understanding|what-is|symptoms|learn)(\/|$|-)/.test(path) || /^(what is|understanding|about|living with) /.test(x.h1.toLowerCase()))
    return r('Disease education', 'Disease-education URL or heading');
  if (!isHome && cond && !inn) return r('Disease education', `URL or title names a condition (${cond[0].trim()})`);
  if (hcp && !isHome) return r('HCP resource', 'Healthcare-professional page');
  if (isHome && pharmaSite) return r('Branded medicine', 'Brand homepage for a prescription medicine');
  if (isHome && m.types.has('Organization') && !rx) return r('Corporate homepage', 'Site homepage with Organization markup and no medicine content');
  if (isHome) return r('Corporate homepage', 'Site homepage');
  if (brandInHead || drugMarkup) return r('Branded medicine', 'Page about the branded medicine');
  if (x.faq.length >= 3) return r('FAQ', 'Several visible question-and-answer pairs');
  if (x.iframes.some((f) => /youtube|vimeo|brightcove|wistia/.test(f.src)) && t.length < 3000) return r('Video', 'Embedded video player');
  // Never fall back to a generic WebPage for a pharma brand site.
  if (pharmaSite) return r('Branded medicine', 'Prescription-medicine site; defaulted to Branded medicine (confirm the type)');
  return r('Other', 'No rule matched; confirm the page type');
}
