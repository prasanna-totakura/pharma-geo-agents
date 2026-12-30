import { describe, expect, it } from 'vitest';
import { healthOf, siteHealth, weighted, type Health } from '@/lib/schema/health';
import { TIER_WEIGHTS } from '@/lib/schema/rules';
import RULES from '@/config/rules.json';
import { pageStatus } from '@/lib/schema/score';
import type { PageContext } from '@/lib/schema/types';

const O = 'https://www.cardivex-sample.example';
const base = (over: Partial<PageContext>): PageContext => ({
  url: `${O}/faq`, origin: O, pageType: 'FAQ', audience: 'Patient', title: 'Cardivex FAQ', h1: 'FAQ', text: '', crumbs: [], profile: {},
  faq: [{ q: 'What is Cardivex?', a: 'A prescription medicine.', selector: 'details' }, { q: 'How do I get a refill?', a: 'Ask.', selector: 'details' }],
  evidence: {
    'FAQPage.name': { value: 'Cardivex FAQ', selector: 'title', source: 'detected' }, 'FAQPage.url': { value: `${O}/faq`, selector: 'canonical', source: 'detected' },
    'MedicalWebPage.name': { value: 'Cardivex FAQ', selector: 'title', source: 'detected' },
    'Organization.name': { value: 'Velora Pharma Inc.', selector: 'footer', source: 'detected' }, 'Organization.url': { value: `${O}/`, selector: 'origin', source: 'detected' },
    'WebSite.name': { value: 'Cardivex', selector: 'profile', source: 'profile' }, 'WebSite.url': { value: `${O}/`, selector: 'origin', source: 'detected' },
  },
  ...over,
});

describe('schema health: weighted tiers (Part C)', () => {
  it('worked example: 60 × 5/6 + 30 × 2/4 + 10 × 1/5 = 67% (the old unweighted method gave 8/15 = 53%)', () => {
    const w = weighted({ must: { expected: 6, correct: 5 }, should: { expected: 4, correct: 2 }, optional: { expected: 5, correct: 1 } });
    expect(w.pct).toBe(67);
    expect(Math.round((8 / 15) * 100)).toBe(53);
    expect(w.tiers.map((t) => t.effWeight)).toEqual([60, 30, 10]);
  });

  it('a tier with nothing expected drops out; its weight is shared in proportion', () => {
    const w = weighted({ must: { expected: 2, correct: 2 }, should: { expected: 2, correct: 0 }, optional: { expected: 0, correct: 0 } });
    expect(w.tiers.map((t) => Math.round(t.effWeight * 10) / 10)).toEqual([66.7, 33.3, 0]);
    expect(w.pct).toBe(67);
    expect(weighted({ must: { expected: 0, correct: 0 }, should: { expected: 0, correct: 0 }, optional: { expected: 0, correct: 0 } }).pct).toBeNull();
  });

  it('weights come from config/rules.json', () => {
    expect(TIER_WEIGHTS).toEqual(RULES.scoring.weights);
  });

  it('page score from the rule rows: blocked and needs-approval items are counted next to the score, not in it', () => {
    const ctx = base({ pageType: 'Branded medicine', url: `${O}/`, siteType: 'BRAND-DTC',
      evidence: { ...base({}).evidence, 'Drug.name': { value: 'Cardivex', selector: 'h1', source: 'detected' }, 'Drug.warning': { value: 'May cause muscle problems.', selector: 'p', source: 'detected', section: 'Important Safety Information' } } });
    const markup = JSON.stringify({ '@context': 'https://schema.org', '@graph': [
      { '@type': 'MedicalWebPage', '@id': `${O}/#webpage`, name: 'Cardivex FAQ', url: `${O}/`, mainEntity: { '@id': `${O}/#drug` } },
      { '@type': 'Drug', '@id': `${O}/#drug`, name: 'Cardivex', warning: 'May cause muscle problems.', aggregateRating: { '@type': 'AggregateRating', ratingValue: 5 } }] });
    const h = healthOf(ctx, markup);
    expect(h.tiers.map((t) => t.tier)).toEqual(['must', 'should', 'optional']);
    expect(h.pct).not.toBeNull();
    expect(h.blocked).toBeGreaterThan(0);
    expect(h.rows.filter((r) => r.state === 'blocked').every((r) => r.tier === null)).toBe(true);
    const counts = Object.fromEntries(h.tiers.map((t) => [t.tier, { expected: t.expected, correct: t.correct }])) as never;
    expect(weighted(counts).pct).toBe(h.pct);
  });

  it('broken JSON: nothing is correct', () => {
    const h = healthOf(base({}), '{"@type":"FAQPage",}');
    expect(h.broken).toBe(true);
    expect(h.correct).toBe(0);
  });

  it('website score = average of the page scores', () => {
    const mk = (pct: number | null): Health => ({ rows: [], tiers: [], pct, expected: 1, correct: 0, wrong: 0, missing: 0, blocked: 1, needsApproval: 0, broken: false });
    const s = siteHealth([{ id: 'a', health: mk(80) }, { id: 'b', health: mk(40) }, { id: 'c', health: mk(null) }]);
    expect(s.pct).toBe(60);
    expect(s.pages).toBe(2);
    expect(s.blocked).toBe(3);
  });
});

describe('page status order (first match wins)', () => {
  const f = (layer: string, severity: string) => ({ layer, severity }) as never;
  it.each([
    [[f('pharma', 'blocked'), f('syntax', 'high')], false, 'Blocked'],
    [[f('content', 'blocked')], true, 'Blocked'],
    [[], false, 'No schema'],
    [[f('google', 'blocked')], true, 'Healthy'],
    [[f('relationships', 'note')], true, 'Healthy'],
    [[f('vocabulary', 'high'), f('content', 'medium')], true, 'Needs work'],
    [[f('content', 'medium')], true, 'Minor issues'],
    [[f('relationships', 'low')], true, 'Healthy'],
    [[f('google', 'high')], true, 'Healthy'],
  ])('%j markup=%s → %s', (findings, hasMarkup, status) => {
    expect(pageStatus(findings as never, hasMarkup as boolean)).toBe(status);
  });
});
