// Rule categories from config/rules.json applied per page (Part B). SAMPLE DATA only (fictional brand).
import { describe, expect, it, beforeAll } from 'vitest';
import { extract } from '@/lib/crawl/extract';
import { detectEvidence } from '@/lib/crawl/evidence';
import { detectSiteType, evaluate, levelOf, type RuleEnv } from '@/lib/schema/rules';
import { coverageFindings, ruleFindings } from '@/lib/schema/coverage';
import { generate } from '@/lib/schema/generator';
import type { PageContext } from '@/lib/schema/types';
import type { PageType } from '@/lib/schema/pageTypes';

const ORIGIN = 'https://www.cardivex.example';
const BRAND = `<html lang="en-US"><head><title>CARDIVEX® (cardivastatin) | Sample brand</title></head><body>
<nav class="breadcrumb"><a href="/">Home</a> › <a href="/treatment">Treatment</a></nav>
<h1>CARDIVEX® (cardivastatin) tablets</h1>
<h2>What is CARDIVEX?</h2><p>CARDIVEX is a prescription medicine used to lower bad cholesterol.</p>
<h2>Important Safety Information</h2>
<p>Do not take CARDIVEX if you have liver problems. CARDIVEX may cause serious muscle problems.</p>
<footer><a href="/pdf/pi.pdf">Prescribing Information</a><p>© 2026 Sample Pharma Inc.</p></footer>
</body></html>`;

async function ctxFor(html: string, path: string, pageType: PageType, profile: PageContext['profile'] = { brand: 'CARDIVEX' }): Promise<PageContext> {
  const url = `${ORIGIN}${path}`;
  const x = await extract(html, url);
  const evidence = detectEvidence(url, ORIGIN, x, pageType, 'Patient', profile);
  return { url, origin: ORIGIN, pageType, audience: 'Patient', title: x.title, h1: x.h1, text: x.text, crumbs: x.crumbs, faq: x.faq, evidence, profile, siteType: 'BRAND-DTC', market: 'United States' };
}
const ENV: RuleEnv = { siteType: 'BRAND-DTC', siteScope: false, market: 'United States' };
const ld = (graph: object[]) => JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });

describe('rule categories (SAMPLE DATA)', () => {
  let ctx!: PageContext;
  beforeAll(async () => { ctx = await ctxFor(BRAND, '/treatment', 'Branded medicine'); });

  it('mainEntity is a Must-have on every page: missing → High, naming the category', () => {
    const markup = ld([{ '@type': 'MedicalWebPage', '@id': `${ORIGIN}/treatment#webpage`, name: ctx.title, url: ctx.url }]);
    const f = ruleFindings(ctx, markup, ENV).find((x) => x.path === 'Page.mainEntity')!;
    expect(f.severity).toBe('high');
    expect(f.category).toBe('must');
    expect(f.message).toMatch(/has no mainEntity/);
    expect(f.reason).toMatch(/^High – Page\.mainEntity is a Must-have item on every page/);
  });

  it('about counts as the main topic too', () => {
    const markup = ld([{ '@type': 'MedicalWebPage', '@id': `${ORIGIN}/treatment#webpage`, about: { '@id': `${ORIGIN}/#condition` } }, { '@type': 'MedicalCondition', '@id': `${ORIGIN}/#condition`, name: 'High cholesterol' }]);
    expect(evaluate(ctx, markup, ENV).find((r) => r.label === 'Page.mainEntity')?.state).toBe('correct');
  });

  it('Conditional items count only when their condition is met, then as Must-have (Medium when missing)', async () => {
    const home = await ctxFor(BRAND.replace(/<nav[\s\S]*?<\/nav>/, ''), '/', 'Branded medicine');
    expect(evaluate(home, '', { ...ENV, siteScope: true }).some((r) => r.item.id === 'base.breadcrumb')).toBe(false); // home page: not met
    const row = evaluate(ctx, '', ENV).find((r) => r.item.id === 'base.breadcrumb')!; // visible trail below home: met
    expect(row.tier).toBe('must');
    expect(levelOf(row)).toBe('medium');
  });

  it('Restricted: visible text with no approval → Blocked "Needs MLR approval", excluded from the score and from the draft', () => {
    const rows = evaluate(ctx, '', ENV);
    const use = rows.find((r) => r.label === 'Drug.description')!;
    expect(use.state).toBe('needsApproval');
    expect(use.tier).toBeNull();
    const f = ruleFindings(ctx, '', ENV, rows).find((x) => x.path === 'Drug.description')!;
    expect(f.message).toMatch(/^Needs MLR approval/);
    expect(f.severity).toBe('critical'); // shown as Blocked from Part D
    expect(f.state).toBe('mlr_pending');
    const drug = generate(ctx).graph.find((n) => n['@type'] === 'Drug')!;
    expect(drug.description).toBeUndefined();
    expect(generate(ctx).rows.find((r) => r.type === 'Drug' && r.prop === 'description')?.state).toBe('Approval required');
  });

  it('Restricted: once MLR approval is recorded the value is generated and scored in its tier', () => {
    const ev = { ...ctx.evidence, 'Drug.description': { ...ctx.evidence['Drug.description'], source: 'approved' as const } };
    const c2 = { ...ctx, evidence: ev };
    const drug = generate(c2).graph.find((n) => n['@type'] === 'Drug')!;
    expect(String(drug.description)).toMatch(/used to lower bad cholesterol/);
    const markup = JSON.stringify({ '@context': 'https://schema.org', '@graph': generate(c2).graph });
    const row = evaluate(c2, markup, ENV).find((r) => r.label === 'Drug.description')!;
    expect(row).toMatchObject({ state: 'correct', tier: 'must', approved: true });
  });

  it('Restricted value in the current schema without approval → blocked', () => {
    const markup = ld([{ '@type': 'Drug', '@id': `${ORIGIN}/#drug`, name: 'CARDIVEX', description: 'CARDIVEX is a prescription medicine used to lower bad cholesterol.' }]);
    const f = ruleFindings(ctx, markup, ENV).find((x) => x.rule === 'rule-restricted')!;
    expect(f.path).toBe('Drug.description');
    expect(f.severity).toBe('critical');
  });

  it('Not allowed items are never generated, and present → Blocked', async () => {
    const trial = await ctxFor('<html><head><title>CARDIVEX phase 3 study</title></head><body><h1>Phase 3 CARDIVEX study</h1><p>NCT01234567</p></body></html>', '/study', 'Clinical study');
    const g = generate(trial).graph;
    expect(g.some((n) => 'phase' in n)).toBe(false);
    expect(g.some((n) => n['@type'] === 'MedicalTherapy' && 'indication' in n)).toBe(false);
    const markup = ld([{ '@type': 'MedicalTrial', '@id': `${ORIGIN}/study#study`, name: 'Phase 3 CARDIVEX study', identifier: 'NCT01234567', phase: 'Phase 3' }]);
    const f = ruleFindings({ ...trial, siteType: 'MED-TRIALS' }, markup, { ...ENV, siteType: 'MED-TRIALS' }).filter((x) => x.rule === 'rule-not-allowed');
    expect(f.map((x) => x.path)).toEqual(['MedicalTrial.phase']);
    const onDrug = ruleFindings(ctx, ld([{ '@type': 'Drug', '@id': `${ORIGIN}/#drug`, name: 'CARDIVEX', indication: 'High cholesterol' }]), ENV).filter((x) => x.rule === 'rule-not-allowed');
    expect(onDrug.map((x) => x.path)).toEqual(['Drug.indication']);
    expect([...f, ...onDrug].every((x) => x.severity === 'critical' && x.category === 'notAllowed')).toBe(true);
  });

  it('Brand on an unbranded disease awareness site is Not allowed', async () => {
    const aware = await ctxFor('<html><head><title>Understanding high cholesterol</title></head><body><h1>What is high cholesterol?</h1></body></html>', '/learn', 'Disease education', {});
    const f = coverageFindings({ ...aware, siteType: 'PAT-AWARE' }, ld([{ '@type': 'Brand', name: 'CARDIVEX' }]));
    expect(f.find((x) => x.rule === 'rule-not-allowed')?.path).toBe('Brand');
  });

  it('a Must-have the page does not show is still expected; the message says to add it to the page first', () => {
    const f = ruleFindings(ctx, ld([{ '@type': 'MedicalWebPage', '@id': `${ORIGIN}/treatment#webpage`, name: ctx.title, url: ctx.url, mainEntity: { '@id': `${ORIGIN}/#drug` } }, { '@type': 'Drug', '@id': `${ORIGIN}/#drug`, name: 'CARDIVEX' }]), ENV)
      .find((x) => x.path === 'MedicalWebPage.lastReviewed')!;
    expect(f.why).toMatch(/add it to the visible page first/);
  });

  it('inLanguage comes only from <html lang>', () => {
    expect(ctx.evidence['MedicalWebPage.inLanguage']?.value).toBe('en-US');
    const page = generate(ctx).graph.find((n) => n['@type'] === 'MedicalWebPage')!;
    expect(page.inLanguage).toBe('en-US');
    expect(page.publisher).toEqual({ '@id': `${ORIGIN}/#organization` });
  });

  it('detects the site type deterministically', () => {
    const p = (url: string, pageType: string, audience = 'Patient', markup = '') => ({ url: `${ORIGIN}${url}`, pageType, audience, markup });
    expect(detectSiteType([p('/', 'Branded medicine'), p('/safety', 'Safety information')], ORIGIN).siteType).toBe('BRAND-DTC');
    expect(detectSiteType([p('/', 'Branded medicine', 'Clinician'), p('/dosing', 'HCP resource', 'Clinician')], ORIGIN).siteType).toBe('BRAND-HCP');
    expect(detectSiteType([p('/', 'Corporate homepage', 'General'), p('/about', 'About', 'General')], ORIGIN).siteType).toBe('CORP-GLOBAL');
    expect(detectSiteType([p('/', 'Other', 'General'), p('/learn', 'Disease education'), p('/symptoms', 'Disease education')], ORIGIN).siteType).toBe('PAT-AWARE');
    expect(detectSiteType([p('/', 'Clinical study'), p('/s/1', 'Clinical study')], ORIGIN).siteType).toBe('MED-TRIALS');
    expect(detectSiteType([p('/', 'Other', 'General', '{"@type":"Hospital","name":"Sample Hospital"}')], ORIGIN).siteType).toBe('PROV');
  });
});
