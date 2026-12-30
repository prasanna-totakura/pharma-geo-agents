// Library-driven recommendations and checks (docs/pharma-medical-schema-library.md). SAMPLE DATA only.
import { describe, expect, it, beforeAll } from 'vitest';
import { extract } from '@/lib/crawl/extract';
import { detectEvidence } from '@/lib/crawl/evidence';
import { generate, recommend } from '@/lib/schema/generator';
import { coverageFindings, typeStates } from '@/lib/schema/coverage';
import { validate } from '@/lib/schema/validator';
import type { PageContext } from '@/lib/schema/types';
import type { PageType } from '@/lib/schema/pageTypes';

const ORIGIN = 'https://www.cardivex.example';
const BRAND_PAGE = `<html><head><title>CARDIVEX® (cardivastatin) | Sample brand</title></head><body>
<h1>CARDIVEX® (cardivastatin) tablets</h1>
<p>CARDIVEX is a prescription medicine used to lower bad cholesterol.</p>
<h2>Important Safety Information</h2>
<p>Do not take CARDIVEX if you have liver problems. CARDIVEX may cause serious muscle problems.</p>
<h2>What should I ask my doctor?</h2><p>Ask about your cholesterol goals.</p>
<p>To report SUSPECTED ADVERSE REACTIONS, contact Sample Pharma at 1-800-555-0100 or FDA at 1-800-FDA-1088 or www.fda.gov/medwatch.</p>
<footer><a href="/pdf/pi.pdf">Prescribing Information</a> <a href="/pdf/mg.pdf">Medication Guide</a><p>© 2026 Sample Pharma Inc.</p></footer>
</body></html>`;

async function ctxFor(html: string, path: string, pageType: PageType, profile = { brand: 'CARDIVEX' }): Promise<PageContext> {
  const url = `${ORIGIN}${path}`;
  const x = await extract(html, url);
  const evidence = detectEvidence(url, ORIGIN, x, pageType, 'Patient', profile);
  return { url, origin: ORIGIN, pageType, audience: 'Patient', title: x.title, h1: x.h1, text: x.text, crumbs: x.crumbs, faq: x.faq, evidence, profile };
}

describe('library as the recommendation source (SAMPLE DATA)', () => {
  let ctx!: PageContext;
  beforeAll(async () => { ctx = await ctxFor(BRAND_PAGE, '/cardivex', 'Branded medicine'); });

  it('detects the PI link, the company AE line (not the FDA line) and therapy evidence', () => {
    expect(ctx.evidence['DigitalDocument.name']?.value).toBe('Prescribing Information');
    expect(ctx.evidence['DigitalDocument.url']?.value).toBe(`${ORIGIN}/pdf/pi.pdf`);
    expect(ctx.evidence['DigitalDocument.encodingFormat']?.value).toBe('application/pdf');
    expect(ctx.evidence['ContactPoint.telephone']?.value).toBe('1-800-555-0100');
    expect(ctx.evidence['MedicalTherapy.seriousAdverseOutcome']?.section).toBe('Important Safety Information');
  });

  it('recommends MedicalTherapy, DigitalDocument, ContactPoint and FAQPage from page evidence', () => {
    const r = recommend(ctx);
    for (const t of ['MedicalTherapy', 'DigitalDocument', 'ContactPoint', 'FAQPage']) expect(r.supporting).toContain(t);
  });

  it('shows the safety gap as "needs MLR approval" and never fills gated values', () => {
    const st = typeStates(ctx, '').find((s) => s.type === 'MedicalTherapy');
    expect(st?.state).toBe('Missing · needs MLR approval');
    const f = coverageFindings(ctx, '').find((c) => c.rule === 'rule-mlr' && c.path === 'MedicalTherapy.seriousAdverseOutcome');
    expect(f?.layer).toBe('pharma');
    expect(f?.category).toBe('restricted');
    expect(f?.state).toBe('mlr_pending');
    const g = generate(ctx);
    const graph = JSON.parse(g.json)['@graph'] as Record<string, unknown>[];
    expect(graph.some((n) => n['@type'] === 'MedicalTherapy')).toBe(false);
    const drug = graph.find((n) => n['@type'] === 'Drug')!;
    expect(drug.warning).toBeUndefined();
    expect(g.rows.find((r) => r.type === 'MedicalTherapy' && r.prop === 'seriousAdverseOutcome')?.state).toBe('Approval required');
  });

  it('builds DigitalDocument about the Drug and the AE ContactPoint on the Organization', () => {
    const graph = JSON.parse(generate(ctx).json)['@graph'] as Record<string, any>[];
    const doc = graph.find((n) => n['@type'] === 'DigitalDocument');
    const drug = graph.find((n) => n['@type'] === 'Drug');
    expect(doc?.about).toEqual({ '@id': drug?.['@id'] });
    expect(drug?.subjectOf).toEqual({ '@id': doc?.['@id'] });
    const org = graph.find((n) => n['@type'] === 'Organization');
    expect(org?.contactPoint).toMatchObject({ contactType: 'adverse event reporting', telephone: '1-800-555-0100' });
  });

  it('outputs MedicalTherapy only with approved values, linked to the Drug', () => {
    const approved: PageContext = { ...ctx, evidence: { ...ctx.evidence, 'MedicalTherapy.seriousAdverseOutcome': { ...ctx.evidence['MedicalTherapy.seriousAdverseOutcome'], source: 'approved' } } };
    const graph = JSON.parse(generate(approved).json)['@graph'] as Record<string, any>[];
    const t = graph.find((n) => n['@type'] === 'MedicalTherapy');
    expect(t?.drug).toEqual({ '@id': graph.find((n) => n['@type'] === 'Drug')?.['@id'] });
    expect(t?.seriousAdverseOutcome?.['@type']).toBe('MedicalEntity');
  });

  it('savings page: Service provided by the Organization, never Offer', async () => {
    const c = await ctxFor('<html><head><title>Savings | CARDIVEX®</title></head><body><h1>CARDIVEX Co-pay Savings Program</h1><p>Eligible patients may pay as little as $0.</p></body></html>', '/savings', 'Savings / access');
    expect(recommend(c).primary).toContain('Service');
    const graph = JSON.parse(generate(c).json)['@graph'] as Record<string, any>[];
    const sv = graph.find((n) => n['@type'] === 'Service');
    expect(sv).toMatchObject({ name: 'CARDIVEX Co-pay Savings Program', serviceType: 'Patient savings program' });
    expect(graph.some((n) => n['@type'] === 'Offer' || n['@type'] === 'Product')).toBe(false);
  });

  it('does not recommend FAQPage without visible Q&A', async () => {
    const c = await ctxFor('<html><head><title>About cholesterol</title></head><body><h1>Understanding high cholesterol</h1><p>Text.</p></body></html>', '/understanding', 'Disease education', { brand: '' });
    expect([...recommend(c).primary, ...recommend(c).supporting]).not.toContain('FAQPage');
  });
});

describe('library rules in the validator (SAMPLE DATA)', () => {
  let ctx!: PageContext;
  beforeAll(async () => { ctx = await ctxFor(BRAND_PAGE, '/cardivex', 'Branded medicine'); });
  const rules = (json: unknown, c: PageContext = ctx) => validate(JSON.stringify(json), { ctx: c }).findings.map((f) => `${f.rule}:${f.severity}`);

  it('R2 fair balance: indication without risk fails a Block rule', () => {
    const r = validate(JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'MedicalTherapy', name: 'CARDIVEX therapy', indication: { '@type': 'ApprovedIndication', name: 'used to lower bad cholesterol' } }] }), { ctx });
    expect(r.findings.some((f) => f.rule === 'fair-balance' && f.severity === 'blocked')).toBe(true);
    expect(r.blocked).toBe(true);
    const ok = rules({ '@context': 'https://schema.org', '@graph': [{ '@type': 'MedicalTherapy', name: 'CARDIVEX therapy', indication: { '@type': 'ApprovedIndication', name: 'x' }, seriousAdverseOutcome: { '@type': 'MedicalEntity', name: 'y' } }] });
    expect(ok.some((r) => r.startsWith('fair-balance'))).toBe(false);
  });

  it('R6 no ratings on an Rx Drug, with a remove fix', () => {
    const r = validate(JSON.stringify({ '@context': 'https://schema.org', '@type': 'Drug', name: 'CARDIVEX', prescriptionStatus: 'https://schema.org/PrescriptionOnly', aggregateRating: { '@type': 'AggregateRating', ratingValue: 5 } }), { ctx });
    const f = r.findings.find((x) => x.rule === 'rx-rating');
    expect(f?.severity).toBe('blocked');
    expect(f?.reason).toMatch(/Not allowed here \(RULE-NO-RATING-RX/);
    expect(f?.fix?.op.kind).toBe('remove');
  });

  it('R4 no Drug on an unbranded disease page', async () => {
    const c = await ctxFor('<html><head><title>High cholesterol</title></head><body><h1>Understanding high cholesterol</h1><p>Text.</p></body></html>', '/understanding', 'Disease education', { brand: '' });
    expect(rules({ '@context': 'https://schema.org', '@type': 'Drug', name: 'Cardivex' }, c)).toContain('unbranded-drug:blocked');
  });

  it('R9 AE contact: reported when the page shows an AE line and the Organization has none', () => {
    expect(rules({ '@context': 'https://schema.org', '@type': 'Organization', name: 'Sample Pharma Inc.', url: `${ORIGIN}/` })).toContain('ae-contact:blocked');
    expect(rules({ '@context': 'https://schema.org', '@type': 'Organization', name: 'Sample Pharma Inc.', url: `${ORIGIN}/`, contactPoint: { '@type': 'ContactPoint', contactType: 'adverse event reporting', telephone: '1-800-555-0100' } })).not.toContain('ae-contact:blocked');
  });
});

describe('content-driven recommendations (SAMPLE DATA)', () => {
  it('recommends FAQPage and VideoObject on any page type that shows them', async () => {
    const html = '<html><head><title>Living with high cholesterol | CARDIVEX®</title></head><body><h1>Living with high cholesterol</h1><iframe src="https://www.youtube.com/embed/x" title="Patient story"></iframe><h3>Is high cholesterol common?</h3><p>Yes, it is common.</p></body></html>';
    const c = await ctxFor(html, '/living', 'Disease education');
    const all = [...recommend(c).primary, ...recommend(c).supporting];
    expect(all).toContain('FAQPage');
    expect(all).toContain('VideoObject');
  });
  it('never adds drug-linked types to an unbranded disease page', async () => {
    const html = '<html><head><title>High cholesterol</title></head><body><h1>Understanding high cholesterol</h1><h2>Important Safety Information</h2><p>Statins may cause muscle problems.</p><footer><a href="/pi.pdf">Prescribing Information</a></footer></body></html>';
    const c = await ctxFor(html, '/understanding', 'Disease education', { brand: '' });
    const all = [...recommend(c).primary, ...recommend(c).supporting];
    expect(all).not.toContain('MedicalTherapy');
    expect(all).not.toContain('DigitalDocument');
  });
});

describe('ISI with sub-headings and a combined "Approved use and ISI" heading (SAMPLE DATA)', () => {
  const html = `<html><head><title>CARDIVEX® (cardivastatin) | Sample</title></head><body><h1>CARDIVEX® (cardivastatin)</h1>
  <h2>APPROVED USE AND IMPORTANT SAFETY INFORMATION</h2><h2>What is CARDIVEX?</h2><p>CARDIVEX is a prescription medicine used to treat primary biliary cholangitis (PBC).</p>
  <h2>Important Safety Information</h2><h4>What are the possible side effects of CARDIVEX?</h4><p>CARDIVEX can cause serious side effects, including bone fractures.</p>
  <footer><a href="/pdf/important-facts.pdf">Important Facts</a></footer></body></html>`;
  let c!: PageContext;
  beforeAll(async () => { c = await ctxFor(html, '/', 'Branded medicine'); });
  it('reads the section through its sub-heading and finds the label document', () => {
    expect(c.evidence['Drug.warning']?.value).toMatch(/serious side effects/);
    expect(c.evidence['ApprovedIndication.name']?.value).toMatch(/used to treat primary biliary cholangitis/);
    expect(c.evidence['DigitalDocument.name']?.value).toBe('Important Facts');
    expect(typeStates(c, '').find((s) => s.type === 'MedicalTherapy')?.state).toBe('Missing · needs MLR approval');
  });
});
describe('condition from the approved-use sentence (SAMPLE DATA)', () => {
  it('names the condition, not the indication wording', async () => {
    const html = `<html><head><title>CARDIVEX® (cardivastatin) | Sample</title></head><body><h1>CARDIVEX® (cardivastatin)</h1><h2>What is CARDIVEX?</h2><p>CARDIVEX is a prescription medicine used to treat primary biliary cholangitis (PBC).</p></body></html>`;
    const c = await ctxFor(html, '/', 'Branded medicine');
    expect(c.evidence['MedicalCondition.name']?.value).toBe('Primary biliary cholangitis');
  });
});
