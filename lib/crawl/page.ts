// Crawl one page: fetch → extract → classify → evidence → existing markup. No DB access here.
import { safeFetch, type FetchOptions } from './fetch';
import { botWall, explainError, explainStatus } from './explain';
import { combineJsonld, extract, type Extracted } from './extract';
import { classify } from './classify';
import { detectEvidence, detectBrand, type Profile } from './evidence';
import type { Audience, Evidence } from '../schema/types';
import type { PageType } from '../schema/pageTypes';

export type CrawledPage = {
  url: string; finalUrl: string; status: number; pageType: PageType; audience: Audience; classifyReason: string; h1Count: number; ldBlocks: number;
  title: string; h1: string; text: string; crumbs: Extracted['crumbs']; faq: Extracted['faq'];
  existingJsonld: string; evidence: Record<string, Evidence>; segments: Extracted['segments']; links: string[];
  detectedBrand?: string;
};
export type CrawlOutcome = { ok: true; page: CrawledPage } | { ok: false; reason: string; skipped: boolean };

export async function crawlPage(url: string, origin: string, profile: Profile, o: FetchOptions = {}): Promise<CrawlOutcome> {
  let r;
  try { r = await safeFetch(url, { ...o, scopeUrl: origin }); }
  catch (e) { return { ok: false, reason: explainError(e), skipped: (e as Error).name === 'BlockedUrlError' }; }
  if (r.loginGated) return { ok: false, reason: 'Login-gated page excluded (no credentials are sent).', skipped: true };
  if (r.status >= 400) return { ok: false, reason: explainStatus(r.status, r.body), skipped: false };
  // Some bot walls answer 200 with a challenge page instead of the content.
  const wall = botWall(r.body);
  if (wall && r.body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').length < 3000)
    return { ok: false, reason: `The site answered with ${wall} (a challenge page instead of the content), which blocks automated crawlers.`, skipped: false };
  if (!/html/i.test(r.contentType)) return { ok: false, reason: `Not an HTML page (${r.contentType || 'unknown type'}).`, skipped: true };
  const x = extract(r.body, r.finalUrl);
  if (x.hasPasswordField && x.text.length < 4000) return { ok: false, reason: 'Login-gated page excluded (password form).', skipped: true };
  const c = classify(r.finalUrl, x, profile.brand);
  const evidence = detectEvidence(r.finalUrl, origin, x, c.pageType, c.audience, profile);
  return {
    ok: true,
    page: {
      url, finalUrl: x.canonical && sameOrigin(x.canonical, origin) ? x.canonical : r.finalUrl, status: r.status,
      pageType: c.pageType, audience: c.audience, classifyReason: c.reason, h1Count: x.h1Count, ldBlocks: x.jsonld.length, title: x.title, h1: x.h1, text: x.text,
      crumbs: x.crumbs, faq: x.faq, existingJsonld: combineJsonld(x.jsonld), evidence, segments: x.segments,
      links: x.links, detectedBrand: detectBrand(x)?.value,
    },
  };
}
const sameOrigin = (a: string, origin: string) => { try { return new URL(a).origin === new URL(origin).origin; } catch { return false; } };
