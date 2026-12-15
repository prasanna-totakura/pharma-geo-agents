// Rule-based page classification (deterministic). The optional LLM may only suggest a type for "Other".
import type { Audience } from '../schema/types';
import type { PageType } from '../schema/pageTypes';
import type { Extracted } from './extract';

const HCP_RE = /\b(for (u\.s\. )?health ?care professionals( only)?|intended for (u\.s\. )?health ?care professionals|hcp site|are you a health ?care professional)\b/i;
const RX_RE = /\b(prescription (medicine|medication|drug)|rx only|important safety information)\b/i;

export function classify(url: string, x: Pick<Extracted, 'title' | 'h1' | 'text' | 'faq' | 'iframes'>, profileBrand?: string): { pageType: PageType; audience: Audience; reason: string } {
  const path = new URL(url).pathname.toLowerCase();
  const head = `${x.title} ${x.h1}`.toLowerCase();
  const t = x.text.slice(0, 20_000);
  const hcp = /\/(hcp|health-?care-?professionals?|professionals?)(\/|$)/.test(path) || HCP_RE.test(t);
  const rx = RX_RE.test(t);
  const audienceFor = (pt: PageType): Audience => (hcp ? 'Clinician' : ['Corporate homepage', 'About', 'Other'].includes(pt) ? 'General' : 'Patient');
  const r = (pageType: PageType, reason: string) => ({ pageType, audience: audienceFor(pageType), reason });

  if (/prescribing-?information|\/pi(\/|$|\.)|full-prescribing|\/label(\/|$)/.test(path) || /prescribing information/.test(head)) return r('Prescribing information', 'URL or title mentions prescribing information');
  if (/safety|\/isi(\/|$)|side-?effects/.test(path) || /important safety information/.test(head)) return r('Safety information', 'URL or title mentions safety information');
  if (/sav(e|ings)|co-?pay|patient-?support|access|afford|cost/.test(path) || /\b(savings|co-?pay card)\b/.test(head)) return r('Savings / access', 'URL or title mentions savings or access');
  if (/clinical-?(trial|stud)|\/stud(y|ies)(\/|$)|\/trials?(\/|$)/.test(path) || /\bNCT\d{8}\b/.test(t)) return r('Clinical study', 'Clinical study URL or NCT identifier');
  if (hcp && /dos(e|ing)|administration/.test(path + ' ' + head)) return r('HCP resource', 'HCP page about dosing');
  if (/\/faqs?(\/|$)|frequently-asked/.test(path) || /\b(faq|frequently asked)\b/.test(head) || x.faq.length >= 3) return r('FAQ', 'FAQ URL, title or several visible Q&A pairs');
  if (/\/videos?(\/|$)/.test(path) || (x.iframes.some((f) => /youtube|vimeo|brightcove|wistia/.test(f.src)) && t.length < 3000)) return r('Video', 'Video URL or embedded video player');
  if (/\/(about|about-us|leadership|our-company|who-we-are)(\/|$)/.test(path)) return r('About', 'About / leadership URL');
  if (/\/(conditions?|diseases?|understanding|what-is|symptoms|learn)(\/|$|-)/.test(path) || /^(what is|understanding|about) /.test(x.h1.toLowerCase())) return r('Disease education', 'Disease-education URL or heading');
  if (hcp) return r('HCP resource', 'Healthcare-professional page');
  const brand = profileBrand?.toLowerCase();
  if (rx && (path === '/' || path === '' || (brand && head.includes(brand)))) return r('Branded medicine', 'Prescription-medicine page about the brand');
  if (path === '/' || path === '') return r('Corporate homepage', 'Site homepage');
  if (rx) return r('Branded medicine', 'Prescription-medicine content');
  return r('Other', 'No rule matched; confirm the page type');
}
