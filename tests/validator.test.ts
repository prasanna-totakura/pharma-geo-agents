import { describe, expect, it } from 'vitest';
import { validate } from '@/lib/schema/validator';
import { applyAll, applyFix } from '@/lib/schema/validator/fixes';
import { CLAIM_RE, DISEASE_RE } from '@/lib/schema/repository.config';
import { CARDIVEX_JSON, SAFETY_PAGE } from './fixtures/cardivex';

const brief = (r: ReturnType<typeof validate>) => r.findings.filter((f) => f.severity !== 'note').map((f) => `${f.severity}/${f.layer}/${f.rule}`);

describe('validator: Cardivex worked example (validator skill)', () => {
  it('without page context: exactly four findings, Blocked (Part D levels)', () => {
    const r = validate(CARDIVEX_JSON);
    expect(brief(r)).toEqual([
      'blocked/pharma/claim',
      'high/vocabulary/prop-not-allowed',
      'high/repository/repo-required',
      'medium/relationships/manufacturer-text',
    ]);
    expect(r.findings.find((f) => f.rule === 'claim')!.message).toContain('safest');
    expect(r.findings.find((f) => f.rule === 'prop-not-allowed')!.path).toBe('dosage');
    expect(r.findings.find((f) => f.rule === 'repo-required')!.message).toMatch(/nonProprietaryName.*activeIngredient/);
    expect(r.blocked).toBe(true);
    expect(r.reviewNote).toMatch(/Human review required/);
  });

  it('with the safety page as context: off-label also fires (all checks per value); Blocked', () => {
    const r = validate(CARDIVEX_JSON, { ctx: SAFETY_PAGE });
    const crit = r.findings.filter((f) => f.severity === 'blocked' && f.layer === 'pharma').map((f) => f.rule);
    expect(crit).toEqual(expect.arrayContaining(['claim', 'off-label']));
    expect(r.findings.find((f) => f.rule === 'off-label')!.reason).toMatch(/^Blocked – .* fails RULE-ONLABEL/);
    expect(r.findings.find((f) => f.rule === 'off-label')!.message).toMatch(/blood pressure/);
    expect(r.blocked).toBe(true);
  });

  it('fix all only removes/links: result unblocked, missing required values NOT invented', () => {
    const { text, applied } = applyAll(CARDIVEX_JSON, { ctx: SAFETY_PAGE });
    const o = JSON.parse(text);
    expect(o.description).toBeUndefined();
    expect(o.dosage).toBeUndefined();
    expect(o.manufacturer).toEqual({ '@id': `${SAFETY_PAGE.origin}/#organization` });
    expect(o.nonProprietaryName).toBeUndefined();
    expect(o.activeIngredient).toBeUndefined();
    expect(applied.length).toBeGreaterThanOrEqual(3);
    const r = validate(text, { ctx: SAFETY_PAGE });
    expect(r.blocked).toBe(false);
    expect(r.findings.some((f) => f.rule === 'repo-required' && !f.fix)).toBe(true);
  });
});

describe('validator: other layers', () => {
  it('invalid JSON with trailing comma: High (technical), broken, fix removes commas', () => {
    const bad = '{"@context":"https://schema.org","@type":"Drug","name":"X",}';
    const r = validate(bad);
    expect(r.broken).toBe(true);
    expect(r.findings[0].severity).toBe('high');
    expect(r.findings[0].reason).toMatch(/validator check “json-invalid”/);
    const f = r.findings[0];
    expect(f.fix?.op.kind).toBe('removeTrailingCommas');
    expect(validate(applyFix(bad, f.id).text).broken).toBe(false);
  });

  it('Google findings are reported separately and never block', () => {
    const v = { '@context': 'https://schema.org', '@type': 'VideoObject', name: 'Cardivex explained' };
    const r = validate(JSON.stringify(v));
    expect(r.findings.some((f) => f.layer === 'google')).toBe(true);
    expect(r.google[0]).toMatchObject({ type: 'VideoObject', ok: false });
    expect(r.blocked).toBe(false);
  });

  it('Product/Offer on a prescription-medicine page is critical and blocks (Q4)', () => {
    const g = { '@context': 'https://schema.org', '@graph': [{ '@type': 'Product', name: 'Cardivex', offers: { '@type': 'Offer', price: '0' } }] };
    const r = validate(JSON.stringify(g), { ctx: { ...SAFETY_PAGE, pageType: 'Savings / access' } });
    expect(r.findings.filter((f) => f.rule === 'rx-commercial').length).toBe(2);
    expect(r.blocked).toBe(true);
    // Not flagged on a non-Rx page
    const r2 = validate(JSON.stringify(g), { ctx: { ...SAFETY_PAGE, pageType: 'Corporate' } });
    expect(r2.findings.some((f) => f.rule === 'rx-commercial')).toBe(false);
  });

  it('gated property: Blocked without evidence (Guardrail R1); Blocked "needs MLR approval" with evidence', () => {
    const d = { '@context': 'https://schema.org', '@type': 'Drug', name: 'Cardivex', nonProprietaryName: 'x', activeIngredient: 'x', warning: 'Do not take Cardivex if you have active liver disease.' };
    expect(validate(JSON.stringify(d)).findings.find((f) => f.rule === 'gated-unsupported')?.severity).toBe('blocked');
    const ctx = { ...SAFETY_PAGE, evidence: { ...SAFETY_PAGE.evidence, 'Drug.warning': { value: d.warning, selector: 'section.isi p', source: 'detected' as const } } };
    const r = validate(JSON.stringify(d), { ctx });
    const ge = r.findings.find((f) => f.rule === 'gated-evidenced')!;
    expect(ge.severity).toBe('blocked');
    expect(ge.pending).toBe(true);
    expect(ge.reason).toMatch(/^Blocked \(needs MLR approval\) – warning is a Restricted property/);
    expect(r.findings.some((f) => f.rule === 'gated-unsupported')).toBe(false);
  });

  it('hidden FAQ question fails RULE-VISIBLE-PARITY: Blocked, removable', () => {
    const faq = { '@context': 'https://schema.org', '@type': 'FAQPage', name: 'Important Safety Information', url: SAFETY_PAGE.url,
      mainEntity: [{ '@type': 'Question', name: 'Can I stop taking Cardivex whenever I like?', acceptedAnswer: { '@type': 'Answer', text: 'Ask your doctor.' } }] };
    const r = validate(JSON.stringify(faq), { ctx: SAFETY_PAGE });
    const f = r.findings.find((x) => x.rule === 'question-hidden')!;
    expect(f.severity).toBe('blocked');
    expect(f.reason).toMatch(/RULE-VISIBLE-PARITY/);
    expect(JSON.parse(applyFix(JSON.stringify(faq), f.id, { ctx: SAFETY_PAGE }).text).mainEntity).toEqual([]);
  });

  it('conflicting @id definitions are merged; dangling refs reported', () => {
    const g = { '@context': 'https://schema.org', '@graph': [
      { '@type': 'Organization', '@id': 'https://a.example/#organization', name: 'Velora Pharma', url: 'https://a.example' },
      { '@type': 'Organization', '@id': 'https://a.example/#organization', name: 'Velora Inc' },
      { '@type': 'WebSite', name: 'Site', url: 'https://a.example', publisher: { '@id': 'https://a.example/#nothing' } },
    ] };
    const r = validate(JSON.stringify(g));
    const f = r.findings.find((x) => x.rule === 'id-conflict')!;
    expect(f.severity).toBe('medium'); // RULE-ID-OWNERSHIP is a Warn rule
    expect(f.reason).toMatch(/RULE-ID-OWNERSHIP.*Warn rule/);
    expect(r.findings.some((x) => x.rule === 'ref-dangling')).toBe(true);
    const merged = JSON.parse(applyFix(JSON.stringify(g), f.id).text);
    expect(merged['@graph'].filter((n: { '@type': string }) => n['@type'] === 'Organization').length).toBe(1);
  });

  it('study status must be a MedicalStudyStatus value (C9)', () => {
    const t = { '@context': 'https://schema.org', '@type': 'MedicalTrial', name: 'T', identifier: 'NCT0', status: 'Ongoing' };
    expect(validate(JSON.stringify(t)).findings.some((f) => f.rule === 'enum-value')).toBe(true);
    t.status = 'https://schema.org/Recruiting';
    expect(validate(JSON.stringify(t)).findings.some((f) => f.rule === 'enum-value')).toBe(false);
  });
});

describe('claim regex and off-label detection', () => {
  it.each(['the safest choice', 'Cures migraines', 'guaranteed results', 'works faster than X', 'risk-free', '100% effective', 'proven to lower'])('flags "%s"', (s) => {
    expect(CLAIM_RE.test(s)).toBe(true);
  });
  it.each(['Important Safety Information', 'a prescription medicine', 'Tell your doctor', 'bestow'])('does not flag "%s"', (s) => {
    expect(CLAIM_RE.test(s)).toBe(false);
  });
  it('off-label only when the page does not name the disease', () => {
    expect(DISEASE_RE.test('treats hypertension')).toBe(true);
    const d = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Drug', name: 'Cardivex', nonProprietaryName: 'x', activeIngredient: 'x', description: 'Used for hypertension.' });
    expect(validate(d, { ctx: SAFETY_PAGE }).findings.some((f) => f.rule === 'off-label')).toBe(true);
    const ctx = { ...SAFETY_PAGE, text: SAFETY_PAGE.text + ' Also approved for hypertension.' };
    expect(validate(d, { ctx }).findings.some((f) => f.rule === 'off-label')).toBe(false);
  });
});
