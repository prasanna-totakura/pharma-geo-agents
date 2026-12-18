import { describe, expect, it } from 'vitest';
import { expectedFor, healthOf, siteHealth } from '@/lib/schema/health';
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

describe('schema health (audit skill)', () => {
  it('FAQ with a hidden question is wrong; page-node props counted once; gated not expected without approval', () => {
    const ctx = base({ evidence: { ...base({}).evidence, 'Drug.warning': { value: 'x', selector: 'p', source: 'detected' } } });
    const exp = expectedFor(ctx);
    expect(exp.filter((e) => e.prop === 'name' && ['FAQPage', 'MedicalWebPage'].includes(e.type)).length).toBe(1);
    expect(exp.some((e) => e.prop === 'warning')).toBe(false);
    const markup = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', name: 'Cardivex FAQ', url: `${O}/faq`,
      mainEntity: [{ '@type': 'Question', name: 'What is Cardivex?' }, { '@type': 'Question', name: 'Is Cardivex better than other statins?' }] });
    const h = healthOf(ctx, markup);
    const faq = h.rows.find((r) => r.key === 'FAQPage.mainEntity')!;
    expect(faq.state).toBe('wrong');
    expect(faq.why).toBe('1 not visible on the page; 1 visible question(s) missing');
    expect(h).toMatchObject({ expected: 3, present: 3, correct: 2, pct: 67 });
  });

  it('broken JSON: nothing present', () => {
    const h = healthOf(base({}), '{"@type":"FAQPage",}');
    expect(h).toMatchObject({ broken: true, present: 0, pct: 0 });
  });

  it('Organization and WebSite are counted once for the domain, using the best result', () => {
    const ctx = base({ pageType: 'Corporate homepage', url: `${O}/`, faq: [] });
    const good = JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization', '@id': `${O}/#organization`, name: 'Velora Pharma Inc.', url: `${O}/` }, { '@type': 'WebSite', name: 'Cardivex', url: `${O}/` }] });
    const p1 = { id: 'a', health: healthOf(ctx, good) };
    const p2 = { id: 'b', health: healthOf(ctx, '') };
    const s = siteHealth([p1, p2]);
    expect(p1.health.expected).toBe(4);
    expect(s.siteRows.length).toBe(4);
    expect(s).toMatchObject({ expected: 4, correct: 4, pct: 100 }); // not 8 expected
  });
});

describe('page status order (first match wins)', () => {
  const f = (layer: string, severity: string) => ({ layer, severity }) as never;
  it.each([
    [[f('pharma', 'critical'), f('syntax', 'critical')], false, 'Blocked – medical conflict'],
    [[], false, 'No markup'],
    [[f('syntax', 'critical'), f('vocabulary', 'high')], true, 'Critical errors'],
    [[f('vocabulary', 'high'), f('content', 'medium')], true, 'Needs work'],
    [[f('content', 'medium')], true, 'Minor issues'],
    [[f('relationships', 'low')], true, 'Healthy'],
    [[f('google', 'high')], true, 'Healthy'],
  ])('%j markup=%s → %s', (findings, hasMarkup, status) => {
    expect(pageStatus(findings as never, hasMarkup as boolean)).toBe(status);
  });
});
