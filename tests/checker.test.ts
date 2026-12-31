// Part E: maker-checker, routing, audit trail, and the library's anti-patterns X1–X27. SAMPLE DATA only.
import { describe, expect, it } from 'vitest';
import RULES from '@/config/rules.json';
import { extract } from '@/lib/crawl/extract';
import { detectEvidence } from '@/lib/crawl/evidence';
import { check, fixLoop, makeAndCheck } from '@/lib/schema/checker';
import { blockedAiCrawlers, siteIssues } from '@/lib/schema/siteChecks';
import { ownerOf } from '@/lib/schema/severity';
import type { RuleEnv } from '@/lib/schema/rules';
import type { PageContext } from '@/lib/schema/types';
import type { PageType } from '@/lib/schema/pageTypes';
import { BRAND_HTML, FIXTURES, ORIGIN, ROBOTS_BLOCKING_AI, TAG_MANAGER_PAGES } from './fixtures/antipatterns';

async function ctxFor(html: string, path: string, pageType: PageType, brand = 'CARDIVEX'): Promise<PageContext> {
  const url = `${ORIGIN}${path}`;
  const x = await extract(html, url);
  const profile = { brand };
  const evidence = detectEvidence(url, ORIGIN, x, pageType, 'Patient', profile);
  return { url, origin: ORIGIN, pageType, audience: 'Patient', title: x.title, h1: x.h1, text: x.text, crumbs: x.crumbs, faq: x.faq, evidence, profile, siteType: 'BRAND-DTC', market: 'United States' };
}
const ENV: RuleEnv = { siteType: 'BRAND-DTC', siteScope: false, market: 'United States' };
const AP = RULES.checker.antiPatterns as Record<string, { check?: string; process?: string }>;

describe('library Part 27 anti-patterns (SAMPLE DATA)', () => {
  it.each(FIXTURES.map((f) => [f.id, f.title, f] as const))('%s %s', async (_id, _t, f) => {
    const ctx = await ctxFor(f.html, f.path, f.pageType, f.brand ?? 'CARDIVEX');
    const c = check(f.json, ctx, { env: ENV });
    const hit = c.issues.filter((i) => i.rule === f.expect.rule && (!f.expect.path || i.path === f.expect.path));
    expect(hit.map((i) => i.level), JSON.stringify(c.issues.map((i) => [i.rule, i.level, i.path]))).toContain(f.expect.level);
    // Every issue names its category or rule ID and who must act.
    expect(hit.every((i) => i.reason && i.owner)).toBe(true);
    if (f.expect.level === 'blocked') expect(c.exportable).toBe(false);
  });

  it('X7 (site level): JSON-LD only through a tag manager', () => {
    expect(siteIssues(undefined, TAG_MANAGER_PAGES).map((i) => [i.rule, i.antiPattern])).toEqual([['tag-manager-only', 'X7']]);
    expect(siteIssues(undefined, [{ tagManager: true, ldBlocks: 1 }])).toEqual([]);
  });

  it('X16 (site level): AI search crawlers blocked in robots.txt', () => {
    expect(blockedAiCrawlers(ROBOTS_BLOCKING_AI)).toEqual(['GPTBot', 'ClaudeBot']);
    const [x] = siteIssues(ROBOTS_BLOCKING_AI, []);
    expect([x.rule, x.antiPattern, x.level]).toEqual(['ai-crawlers-blocked', 'X16', 'medium']);
    expect(blockedAiCrawlers('User-agent: *\nDisallow: /admin/\n')).toEqual([]);
  });

  it.each(['X12', 'X13', 'X14', 'X25', 'X27'])('%s is a process check, not machine-detectable', (id) => {
    expect(AP[id].process).toMatch(/Process check, not machine-detectable/);
  });

  it('every anti-pattern X1–X27 is covered by a fixture, a site check or a process check', () => {
    const tested = new Set([...FIXTURES.map((f) => f.id), 'X7', 'X16', 'X12', 'X13', 'X14', 'X25', 'X27']);
    for (let i = 1; i <= 27; i++) {
      expect(tested.has(`X${i}`), `X${i}`).toBe(true);
      expect(AP[`X${i}`]?.check ?? AP[`X${i}`]?.process, `config X${i}`).toBeTruthy();
    }
  });
});

describe('maker → checker (SAMPLE DATA)', () => {
  it('the generated draft passes the independent checker and every value has an audit-trail row', async () => {
    const ctx = await ctxFor(BRAND_HTML, '/cardivex', 'Branded medicine');
    const m = makeAndCheck(ctx, { env: ENV });
    expect(m.check.exportable).toBe(true);
    expect(m.check.trail.length).toBeGreaterThan(3);
    for (const t of m.check.trail) {
      expect(t.pageUrl).toBe(`${ORIGIN}/cardivex`);
      expect([t.item, t.value, t.sourceText, t.rule, t.checker, t.approval].every(Boolean)).toBe(true);
    }
  });

  it('a failing value is removed (never rewritten) and the block is checked again', async () => {
    const ctx = await ctxFor(BRAND_HTML, '/cardivex', 'Branded medicine');
    const bad = JSON.stringify({ '@context': 'https://schema.org', '@graph': [
      { '@type': 'MedicalWebPage', '@id': `${ORIGIN}/cardivex#webpage`, name: 'CARDIVEX® (cardivastatin) | Sample brand', description: 'Cuts heart attacks by 90 percent.' },
      { ...{ '@type': 'Drug', '@id': `${ORIGIN}/#drug`, name: 'CARDIVEX' }, aggregateRating: { '@type': 'AggregateRating', ratingValue: 5 } },
    ] });
    const r = fixLoop(bad, ctx, { env: ENV });
    expect(r.check.exportable, JSON.stringify(r.check.issues.map((i) => [i.rule, i.level, i.path]))).toBe(true);
    expect(r.removed.map((x) => x.path).sort()).toEqual(['@graph › 0 › description', '@graph › 1 › aggregateRating']);
    const out = JSON.parse(r.json)['@graph'];
    expect(out[0].description).toBeUndefined();
    expect(out[1].aggregateRating).toBeUndefined();
    expect(out[1].name).toBe('CARDIVEX'); // nothing else changed
  });

  it('a Blocked issue that cannot be removed keeps the block out of the export', async () => {
    const f = FIXTURES.find((x) => x.id === 'X17')!;
    const ctx = await ctxFor(f.html, f.path, f.pageType);
    const r = fixLoop(f.json, ctx, { env: ENV });
    expect(r.check.exportable).toBe(false);
    expect(r.check.issues.find((i) => i.rule === 'isi-hidden')!.owner).toBe('not_exportable');
  });

  it('a Restricted value without MLR approval is held for MLR and kept out of the export; approval clears it', async () => {
    const ctx = await ctxFor(BRAND_HTML, '/cardivex', 'Branded medicine');
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Drug', '@id': `${ORIGIN}/#drug`, name: 'CARDIVEX', warning: 'Do not take CARDIVEX if you have liver problems.' }] });
    const r = fixLoop(json, ctx, { env: ENV });
    expect(r.removed.some((x) => x.owner === 'mlr' && /warning/.test(x.path))).toBe(true);
    expect(JSON.parse(r.json)['@graph'][0].warning).toBeUndefined();
    // With the approval recorded (MLR-approved label text as the source), the value stays.
    ctx.evidence['Drug.warning'] = { ...ctx.evidence['Drug.warning']!, source: 'approved' };
    const ok = fixLoop(json, ctx, { env: ENV, approved: new Set(['Drug.warning']) });
    expect(JSON.parse(ok.json)['@graph'][0].warning).toMatch(/liver/);
    expect(ok.check.trail.find((t) => t.item === 'Drug.warning')!.approval).toBe('Approved');
  });
});

describe('governance routing (who must act)', () => {
  it.each([
    [{ severity: 'blocked', category: 'restricted' }, 'mlr'],
    [{ severity: 'blocked', pending: true }, 'mlr'],
    [{ severity: 'high', state: 'mlr_pending' }, 'mlr'],
    [{ severity: 'blocked', category: 'notAllowed' }, 'not_exportable'],
    [{ severity: 'blocked' }, 'not_exportable'],
    [{ severity: 'high' }, 'seo'],
    [{ severity: 'medium' }, 'seo'],
    [{ severity: 'low' }, 'seo'],
  ] as const)('%j → %s', (f, owner) => {
    expect(ownerOf(f)).toBe(owner);
  });
});
