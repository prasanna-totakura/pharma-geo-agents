// SAMPLE DATA – fictional brand CARDIVEX (cardivastatin) and fictional company Sample Pharma.
// One fixture per anti-pattern in docs/pharma-medical-schema-library.md Part 27 (X1–X27).
import type { PageType } from '@/lib/schema/pageTypes';

export const ORIGIN = 'https://www.cardivex.example';

export const BRAND_HTML = `<html lang="en-US"><head><title>CARDIVEX® (cardivastatin) | Sample brand</title></head><body>
<h1>CARDIVEX® (cardivastatin) tablets</h1>
<h2>What is CARDIVEX?</h2><p>CARDIVEX is a prescription medicine used to lower bad cholesterol.</p>
<h2>Important Safety Information</h2>
<p>Do not take CARDIVEX if you have liver problems. CARDIVEX may cause serious muscle problems.</p>
<footer><a href="/pdf/pi.pdf">Prescribing Information</a><p>© 2026 Sample Pharma Inc.</p></footer>
</body></html>`;
/** X17: the safety information is only in an image (no ISI text). */
const NO_ISI_HTML = `<html lang="en-US"><head><title>CARDIVEX® | Sample brand</title></head><body>
<h1>CARDIVEX® (cardivastatin) tablets</h1><p>CARDIVEX is a prescription medicine used to lower bad cholesterol.</p>
<img src="/isi.png" alt=""></body></html>`;
const UNBRANDED_HTML = '<html lang="en-US"><body><h1>Understanding high cholesterol</h1><p>High cholesterol often has no symptoms. Talk to your doctor.</p></body></html>';
const CAREERS_HTML = '<html lang="en-US"><head><title>Careers at Sample Pharma</title></head><body><h1>Careers at Sample Pharma</h1><p>Join our team.</p></body></html>';
const CORPORATE_HTML = `<html lang="en-US"><head><title>Our medicines | Sample Pharma</title></head><body><h1>Our medicines</h1>
<p>CARDIVEX® (cardivastatin) is a prescription medicine used to lower bad cholesterol.</p></body></html>`;
const MEDINFO_HTML = `<html lang="en-US"><head><title>Medical information | Sample Pharma</title></head><body><h1>Standard response: CARDIVEX® in heart failure</h1>
<p>CARDIVEX is a prescription medicine used to lower bad cholesterol. Do not take CARDIVEX if you have liver problems.</p></body></html>`;
const TESTIMONIAL_HTML = `<html lang="en-US"><head><title>Patient stories | CARDIVEX®</title></head><body><h1>Patient stories</h1>
<p>“CARDIVEX changed my life,” says Ana.</p><h2>Important Safety Information</h2><p>Do not take CARDIVEX if you have liver problems.</p></body></html>`;

const D = { '@type': 'Drug', '@id': `${ORIGIN}/#drug`, name: 'CARDIVEX', prescriptionStatus: 'https://schema.org/PrescriptionOnly' };
const ld = (g: object[]) => JSON.stringify({ '@context': 'https://schema.org', '@graph': g });

export type Fixture = {
  id: string; title: string; html: string; path: string; pageType: PageType; brand?: string; json: string;
  /** The check that must fire, its level, and (optionally) the path it reports. */
  expect: { rule: string; level: 'blocked' | 'high' | 'medium' | 'low'; path?: string };
};

export const FIXTURES: Fixture[] = [
  { id: 'X1', title: 'indication directly on Drug', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ ...D, indication: 'High cholesterol' }]), expect: { rule: 'rule-not-allowed', level: 'blocked', path: 'Drug.indication' } },
  { id: 'X2', title: 'possibleTreatment to an unapproved use', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ '@type': 'MedicalCondition', name: 'Heart failure', possibleTreatment: { '@id': `${ORIGIN}/#drug` } }, D]), expect: { rule: 'offlabel-link', level: 'blocked' } },
  { id: 'X3', title: 'brand Drug on an unbranded page', html: UNBRANDED_HTML, path: '/understanding', pageType: 'Disease education', brand: '', json: ld([{ '@type': 'Drug', name: 'CARDIVEX' }]), expect: { rule: 'unbranded-drug', level: 'blocked' } },
  { id: 'X4', title: 'rating on an Rx Drug', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ ...D, aggregateRating: { '@type': 'AggregateRating', ratingValue: 5 } }]), expect: { rule: 'rx-rating', level: 'blocked' } },
  { id: 'X5', title: 'schema-only claim', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ '@type': 'MedicalWebPage', name: 'CARDIVEX® (cardivastatin) | Sample brand', description: 'Cuts heart attacks by 90 percent.' }]), expect: { rule: 'text-not-visible', level: 'blocked' } },
  { id: 'X6', title: 'approved use without safety', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ '@type': 'MedicalTherapy', name: 'CARDIVEX therapy', indication: { '@type': 'ApprovedIndication', name: 'used to lower bad cholesterol' } }]), expect: { rule: 'fair-balance', level: 'blocked' } },
  { id: 'X8', title: 'aspect', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ '@type': 'MedicalWebPage', name: 'CARDIVEX', aspect: 'Treatment' }]), expect: { rule: 'prop-superseded', level: 'medium' } },
  { id: 'X9', title: 'phase on MedicalTrial', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ '@type': 'MedicalTrial', name: 'CARDIVEX', phase: 'Phase 3' }]), expect: { rule: 'prop-not-allowed', level: 'high' } },
  { id: 'X10', title: 'pregnancyCategory letter value', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ ...D, pregnancyCategory: 'https://schema.org/FDAcategoryX' }]), expect: { rule: 'pregnancy-category', level: 'blocked' } },
  { id: 'X11', title: 'MedicalWebPage on a careers page', html: CAREERS_HTML, path: '/careers', pageType: 'About', json: ld([{ '@type': 'MedicalWebPage', name: 'Careers at Sample Pharma' }]), expect: { rule: 'rule-not-allowed', level: 'blocked', path: 'MedicalWebPage' } },
  { id: 'X15', title: 'EU label content on a US page', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ '@type': 'MedicalWebPage', name: 'CARDIVEX', inLanguage: 'de-DE' }]), expect: { rule: 'market-scope', level: 'blocked' } },
  { id: 'X17', title: 'ISI only in an image', html: NO_ISI_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ ...D }]), expect: { rule: 'isi-hidden', level: 'blocked' } },
  { id: 'X18', title: 'Physician for an individual', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ '@type': 'Physician', name: 'Dr Jane Roe' }]), expect: { rule: 'physician-individual', level: 'medium' } },
  { id: 'X19', title: 'placeholder NDC', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ ...D, code: { '@type': 'MedicalCode', codeValue: '00000-0000-00', codingSystem: 'NDC' } }]), expect: { rule: 'identifier-placeholder', level: 'blocked' } },
  { id: 'X20', title: 'testimonial without disclosure', html: TESTIMONIAL_HTML, path: '/stories', pageType: 'Branded medicine', json: ld([{ '@type': 'Review', reviewBody: 'CARDIVEX changed my life', author: { '@type': 'Person', name: 'Ana' } }]), expect: { rule: 'testimonial-disclosure', level: 'medium' } },
  { id: 'X21', title: 'node by site family, not page intent', html: CAREERS_HTML, path: '/careers', pageType: 'About', json: ld([{ '@type': 'MedicalWebPage', name: 'Careers at Sample Pharma', about: { '@id': `${ORIGIN}/#drug` } }]), expect: { rule: 'rule-not-allowed', level: 'blocked', path: 'MedicalWebPage' } },
  { id: 'X22', title: 'generic MedicalStudy', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ '@type': 'MedicalStudy', name: 'CARDIVEX' }]), expect: { rule: 'generic-study', level: 'medium' } },
  { id: 'X23', title: 'product facts redefined on another domain', html: BRAND_HTML, path: '/cardivex', pageType: 'Branded medicine', json: ld([{ '@type': 'Drug', '@id': 'https://www.samplepharma.example/#cardivex', name: 'CARDIVEX', activeIngredient: 'cardivastatin', nonProprietaryName: 'cardivastatin' }]), expect: { rule: 'id-redefined', level: 'medium' } },
  { id: 'X24', title: 'off-label standard response to public crawlers', html: MEDINFO_HTML, path: '/medinfo/heart-failure', pageType: 'HCP resource', json: ld([{ '@type': 'MedicalCondition', name: 'Heart failure', drug: { '@id': `${ORIGIN}/#drug` } }, D]), expect: { rule: 'offlabel-link', level: 'blocked' } },
  { id: 'X26', title: 'product claim on a corporate page without ISI', html: CORPORATE_HTML, path: '/our-medicines', pageType: 'Corporate homepage', json: ld([{ '@type': 'MedicalTherapy', name: 'CARDIVEX', indication: { '@type': 'ApprovedIndication', name: 'used to lower bad cholesterol' } }]), expect: { rule: 'fair-balance', level: 'blocked' } },
];

/** X7 and X16: site-level fixtures. */
export const ROBOTS_BLOCKING_AI = `User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /\n\nUser-agent: PerplexityBot\nDisallow: /private/\n`;
export const TAG_MANAGER_PAGES = [{ tagManager: true, ldBlocks: 0 }, { tagManager: true, ldBlocks: 0 }];
