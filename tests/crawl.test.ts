import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkUrl, isPublicIp, BlockedUrlError } from '@/lib/crawl/guard';
import { safeFetch } from '@/lib/crawl/fetch';
import { loadRobots } from '@/lib/crawl/robots';
import { sitemapUrls } from '@/lib/crawl/sitemap';
import { crawlPage } from '@/lib/crawl/page';
import { startFixtureSite } from './helpers/fixtureServer';

describe('SSRF guard', () => {
  it.each([
    'http://localhost/', 'http://127.0.0.1/', 'http://10.0.0.5/', 'http://192.168.1.1/', 'http://172.16.0.1/', 'http://169.254.169.254/latest/meta-data/',
    'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://metadata.google.internal/', 'http://intranet/', 'http://app.local/', 'http://2130706433/',
    'file:///etc/passwd', 'ftp://example.com/', 'javascript:alert(1)', 'https://user:pw@example.com/', 'https://example.com:8443/', 'http://0.0.0.0/', 'http://100.64.0.1/',
  ])('blocks %s', (u) => { expect(() => checkUrl(u)).toThrow(BlockedUrlError); });
  it.each(['https://www.example.com/', 'http://example.org/a?b=1', 'https://93.184.216.34/'])('allows %s', (u) => { expect(() => checkUrl(u)).not.toThrow(); });
  it('public IP classification', () => {
    expect(isPublicIp('8.8.8.8')).toBe(true);
    expect(isPublicIp('fd00::1')).toBe(false);
    expect(isPublicIp('::ffff:10.0.0.1')).toBe(false);
  });
  it('blocks loopback in production mode even for a live local server', async () => {
    const site = await startFixtureSite();
    await expect(safeFetch(`${site.origin}/`)).rejects.toThrow(/port|IP/);
    await site.close();
  });
});

describe('crawl against the local fixture site (SAMPLE DATA)', () => {
  let site: Awaited<ReturnType<typeof startFixtureSite>>;
  const o = { allowPrivateForTests: true };
  beforeAll(async () => { site = await startFixtureSite(); });
  afterAll(async () => { await site.close(); });

  it('robots.txt is respected and lists the sitemap', async () => {
    const r = await loadRobots(site.origin, o);
    expect(await r.isAllowed(`${site.origin}/safety`)).toBe(true);
    expect(await r.isAllowed(`${site.origin}/private/secret`)).toBe(false);
    expect(r.sitemaps[0]).toBe(`${site.origin}/sitemap.xml`);
  });

  it('sitemap discovery stays on the site', async () => {
    const { urls } = await sitemapUrls(site.origin, [`${site.origin}/sitemap.xml`], 25, o);
    expect(urls).toContain(`${site.origin}/safety`);
  });

  it('redirects outside the domain in scope and to metadata are refused', async () => {
    await expect(safeFetch(`${site.origin}/offsite`, { ...o, scopeUrl: site.origin })).rejects.toThrow(/outside the domain/);
    const r = await crawlPage(`${site.origin}/to-metadata`, site.origin, {}, o);
    expect(r.ok).toBe(false);
  });

  it('login-gated pages are excluded', async () => {
    const r = await crawlPage(`${site.origin}/login`, site.origin, {}, o);
    expect(r).toMatchObject({ ok: false, skipped: true });
    if (!r.ok) expect(r.reason).toMatch(/Login-gated/);
  });

  it('homepage: classified, brand + generic detected with selectors, existing markup captured', async () => {
    const r = await crawlPage(`${site.origin}/`, site.origin, {}, o);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.page.pageType).toBe('Branded medicine');
    expect(r.page.evidence['Drug.name']).toMatchObject({ value: 'CARDIVEX', source: 'detected' });
    expect(r.page.evidence['Drug.nonProprietaryName'].value).toBe('cardivastatin calcium');
    expect(r.page.evidence['Drug.nonProprietaryName'].selector).toMatch(/p/);
    expect(r.page.evidence['Drug.dosageForm'].value).toBe('Tablet');
    expect(r.page.evidence['Drug.prescriptionStatus'].value).toBe('PrescriptionOnly');
    expect(r.page.evidence['Organization.name'].value).toBe('Velora Pharma Inc.');
    expect(r.page.evidence['Drug.warning'].note).toMatch(/Gated/);
    expect(r.page.existingJsonld).toContain('Offer');
  });

  it('page types and audience: safety, FAQ, savings, HCP', async () => {
    const get = async (p: string) => { const r = await crawlPage(`${site.origin}${p}`, site.origin, { brand: 'Cardivex' }, o); if (!r.ok) throw new Error(r.reason); return r.page; };
    const s = await get('/safety');
    expect(s.pageType).toBe('Safety information');
    expect(s.crumbs.map((c) => c.name)).toEqual(['Home', 'Safety information']);
    expect(s.evidence['MedicalWebPage.lastReviewed'].value).toBe('2026-03-03');
    const f = await get('/faq');
    expect(f.pageType).toBe('FAQ');
    expect(f.faq.map((q) => q.q)).toEqual(['What is Cardivex?', 'How do I get a refill?', 'Where can I learn about savings?']);
    expect((await get('/savings')).pageType).toBe('Savings / access');
    const h = await get('/hcp/dosing');
    expect(h).toMatchObject({ pageType: 'HCP resource', audience: 'Clinician' });
    expect(h.evidence['DrugStrength.strengthValue'].value).toBe('10 mg, 20 mg, 40 mg, 80 mg');
  });
});

describe('Python crawler unit tests (crawler/tests)', () => {
  it('guard, connect-time DNS check, failure reasons, extraction and sitemap parsing pass', async () => {
    const { spawnSync } = await import('node:child_process');
    const { pythonPath } = await import('@/lib/crawl/python');
    const r = spawnSync(pythonPath(), ['-m', 'unittest', 'discover', '-s', 'crawler/tests', '-t', '.'], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
    expect(r.status, r.stderr).toBe(0);
  }, 60_000);
});
