// Crawl one page: Python fetches and extracts (crawler/__main__.py "page"); classification, evidence and
// current schema stay here. No DB access here.
import { config } from '../config';
import { callPython, normUrl } from './python';
import { pyOpts, type FetchOptions } from './fetch';
import { combineJsonld, normaliseExtracted, type Extracted } from './extract';
import { classify } from './classify';
import { detectEvidence, detectBrand, type Profile } from './evidence';
import type { Audience, Evidence } from '../schema/types';
import type { PageType } from '../schema/pageTypes';

export type CrawledPage = {
  url: string; finalUrl: string; status: number; pageType: PageType; audience: Audience; classifyReason: string; h1Count: number; ldBlocks: number;
  title: string; h1: string; text: string; crumbs: Extracted['crumbs']; faq: Extracted['faq'];
  existingJsonld: string; evidence: Record<string, Evidence>; segments: Extracted['segments']; links: string[];
  detectedBrand?: string;
  tagManager?: boolean;
};
export type CrawlOutcome = { ok: true; page: CrawledPage } | { ok: false; reason: string; skipped: boolean };

type PageReply = { ok: true; status: number; finalUrl: string; extracted: Extracted } | { ok: false; reason: string; skipped: boolean };

export async function crawlPage(url: string, origin: string, profile: Profile, o: FetchOptions = {}): Promise<CrawlOutcome> {
  const r = (await callPython('page', { url, scope: origin, ua: config.userAgent(), opts: pyOpts(o) })) as unknown as PageReply;
  if (!r.ok) return { ok: false, reason: r.reason, skipped: r.skipped };
  const finalUrl = normUrl(r.finalUrl) || r.finalUrl;
  const x = normaliseExtracted(r.extracted);
  if (x.noindex) return { ok: false, reason: 'Page set to noindex (robots meta tag); excluded.', skipped: true };
  const c = classify(finalUrl, x, profile.brand);
  const evidence = detectEvidence(finalUrl, origin, x, c.pageType, c.audience, profile);
  return {
    ok: true,
    page: {
      url, finalUrl: x.canonical && sameOrigin(x.canonical, origin) ? x.canonical : finalUrl, status: r.status,
      pageType: c.pageType, audience: c.audience, classifyReason: c.reason, h1Count: x.h1Count, ldBlocks: x.jsonld.length, title: x.title, h1: x.h1, text: x.text,
      crumbs: x.crumbs, faq: x.faq, existingJsonld: combineJsonld(x.jsonld), evidence, segments: x.segments,
      links: x.links, detectedBrand: detectBrand(x)?.value, tagManager: !!x.tagManager,
    },
  };
}
const sameOrigin = (a: string, origin: string) => { try { return new URL(a).origin === new URL(origin).origin; } catch { return false; } };
