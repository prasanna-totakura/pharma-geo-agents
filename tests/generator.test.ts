import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generate } from '@/lib/schema/generator';
import { validate } from '@/lib/schema/validator';
import { crawlPage, type CrawledPage } from '@/lib/crawl/page';
import type { PageContext } from '@/lib/schema/types';
import { startFixtureSite } from './helpers/fixtureServer';
import { SAFETY_PAGE, ORIGIN } from './fixtures/cardivex';

const ctxOf = (p: CrawledPage, origin: string, productUrl?: string): PageContext => ({
  url: p.finalUrl, origin, pageType: p.pageType, audience: p.audience, title: p.title, h1: p.h1, text: p.text,
  crumbs: p.crumbs, faq: p.faq, evidence: p.evidence, profile: {}, productUrl,
});
const nodes = (json: string) => JSON.parse(json)['@graph'] as Record<string, unknown>[];
const byType = (json: string, t: string) => nodes(json).filter((n) => n['@type'] === t);

describe('generator on the fixture site (SAMPLE DATA)', () => {
  let site: Awaited<ReturnType<typeof startFixtureSite>>;
  const pages: Record<string, CrawledPage> = {};
  beforeAll(async () => {
    site = await startFixtureSite();
    // As in an audit: the brand detected on the homepage becomes the profile for the other pages.
    const home = await crawlPage(`${site.origin}/`, site.origin, {}, { allowPrivateForTests: true });
    const brand = home.ok ? home.page.detectedBrand : undefined;
    const molecule = home.ok ? home.page.evidence['Drug.nonProprietaryName']?.value : undefined;
    expect([brand, molecule]).toEqual(['CARDIVEX', 'cardivastatin calcium']);
    for (const p of ['/', '/safety', '/faq', '/savings', '/hcp/dosing']) {
      const r = await crawlPage(`${site.origin}${p}`, site.origin, { brand, molecule }, { allowPrivateForTests: true });
      if (!r.ok) throw new Error(r.reason);
      pages[p] = r.page;
    }
  });
  afterAll(async () => { await site.close(); });

  it('same Drug @id on product, safety and HCP pages; manufacturer linked by @id', () => {
    const product = pages['/'].finalUrl;
    const ids = ['/', '/safety', '/hcp/dosing'].map((p) => byType(generate(ctxOf(pages[p], site.origin, product)).json, 'Drug')[0]?.['@id']);
    expect(ids[0]).toBe(`${product.replace(/#.*$/, '')}#drug`);
    expect(new Set(ids).size).toBe(1);
    const drug = byType(generate(ctxOf(pages['/'], site.origin, product)).json, 'Drug')[0];
    expect(drug.manufacturer).toEqual({ '@id': `${site.origin}/#organization` });
    expect(drug.prescriptionStatus).toBe('https://schema.org/PrescriptionOnly');
  });

  it('gated values stay out without approval, even when detected on the page (C11)', () => {
    const g = generate(ctxOf(pages['/'], site.origin));
    expect(g.json).not.toContain('active liver disease');
    const row = g.rows.find((r) => r.type === 'Drug' && r.prop === 'warning')!;
    expect(row).toMatchObject({ state: 'Approval required', value: '' });
    // With an approved source it is output (and the validator flags it for MLR review, not as blocking)
    const ctx = ctxOf(pages['/'], site.origin);
    ctx.evidence = { ...ctx.evidence, 'Drug.warning': { ...ctx.evidence['Drug.warning'], source: 'approved' } };
    const g2 = generate(ctx);
    expect(byType(g2.json, 'Drug')[0].warning).toMatch(/liver/);
    const v = validate(g2.json, { ctx });
    expect(v.findings.some((f) => f.rule === 'gated-evidenced' || f.rule === 'gated-unsupported')).toBe(false); // approved source: not flagged
    expect(v.findings.filter((f) => f.severity === 'blocked' && f.rule.startsWith('gated'))).toEqual([]);
  });

  it('never outputs empty entities or Product/Offer; strengths nest as DrugStrength', () => {
    for (const p of Object.values(pages)) {
      const g = generate(ctxOf(p, site.origin));
      for (const n of g.graph) expect(Object.keys(n).some((k) => !k.startsWith('@'))).toBe(true);
      expect(g.json).not.toMatch(/"@type": "(Product|Offer)"/);
    }
    expect(generate(ctxOf(pages['/'], site.origin), { existingJsonld: pages['/'].existingJsonld }).notRecommended).toEqual(['Product', 'Offer']);
    const hcp = byType(generate(ctxOf(pages['/hcp/dosing'], site.origin)).json, 'Drug')[0];
    expect(hcp.availableStrength).toEqual([10, 20, 40, 80].map((v) => ({ '@type': 'DrugStrength', strengthValue: v, strengthUnit: 'mg', activeIngredient: 'cardivastatin calcium' })));
  });

  it('FAQ uses only visible pairs, verbatim', () => {
    const g = generate(ctxOf(pages['/faq'], site.origin));
    const faq = byType(g.json, 'FAQPage')[0];
    expect((faq.mainEntity as { name: string }[]).map((q) => q.name)).toEqual(pages['/faq'].faq.map((q) => q.q));
  });

  it('generated markup validates with no critical or high findings and is not blocked', () => {
    for (const p of ['/', '/safety', '/faq', '/savings', '/hcp/dosing']) {
      const ctx = ctxOf(pages[p], site.origin, pages['/'].finalUrl);
      const v = validate(generate(ctx).json, { ctx });
      const bad = v.findings.filter((f) => (f.severity === 'blocked' || f.severity === 'high') && f.layer !== 'google');
      expect({ p, bad: bad.map((f) => f.message) }).toEqual({ p, bad: [] });
      expect(v.blocked).toBe(false);
    }
  });
});

describe('generator: never invents values', () => {
  it('missing required values are reported, not filled', () => {
    const g = generate(SAFETY_PAGE);
    expect(g.missingRequired).toContainEqual({ type: 'Drug', props: ['nonProprietaryName', 'activeIngredient'] });
    expect(JSON.parse(g.json)['@graph'].find((n: { '@type': string }) => n['@type'] === 'Drug').nonProprietaryName).toBeUndefined();
  });
  it('no Drug when nothing about the drug is detected (profile alone is not page evidence)', () => {
    const ctx: PageContext = { ...SAFETY_PAGE, evidence: {}, profile: { brand: 'Cardivex' }, url: `${ORIGIN}/safety` };
    const g = generate(ctx);
    expect(byType(g.json, 'Drug')).toEqual([]);
    expect(g.json).not.toMatch(/dosage|doseSchedule|indication/);
  });
});
