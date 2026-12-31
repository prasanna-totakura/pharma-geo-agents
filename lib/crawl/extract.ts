// Page extraction, implemented in Python with lxml + extruct (crawler/extract.py). Every value keeps a CSS
// selector so it can be traced and verified. Crawled text is untrusted data: stored and matched, never
// executed or followed as instructions.
import { callPython, normUrl } from './python';

export type Segment = { id: string; selector: string; text: string; tag: string };
export type Extracted = {
  title: string; h1: string; h1Count: number; canonical: string; metaDescription: string; siteName: string; noindex: boolean;
  /** <html lang>, e.g. en-US (evidence for inLanguage). */
  lang?: string;
  /** A tag manager script loads (library X7). */
  tagManager?: boolean;
  /** Visible H1s (hidden modals and exit interstitials excluded). */
  h1s: string[];
  text: string; segments: Segment[];
  crumbs: { name: string; url: string }[];
  faq: { q: string; a: string; selector: string }[];
  /** JSON-LD blocks; microdata items are converted to JSON-LD and appended (see microdataItems). */
  jsonld: string[]; links: string[];
  /** How many of the jsonld entries came from microdata. */
  microdataItems?: number;
  /** Links to label documents (PI, Medication Guide, IFU, SmPC, PIL) by their visible anchor text. Library H7. */
  docLinks?: { name: string; url: string; selector: string }[];
  hasPasswordField: boolean; iframes: { src: string; title: string; selector: string }[];
  logo?: { url: string; selector: string };
};

/** Normalise the URLs Python returns so they compare equal to URLs built with `new URL()` in TypeScript. */
export function normaliseExtracted(x: Extracted): Extracted {
  return {
    ...x,
    canonical: normUrl(x.canonical),
    links: [...new Set(x.links.map(normUrl).filter(Boolean))],
    docLinks: x.docLinks?.map((d) => ({ ...d, url: normUrl(d.url) || d.url })),
    crumbs: x.crumbs.map((c) => ({ ...c, url: normUrl(c.url) || c.url })),
    iframes: x.iframes.map((f) => ({ ...f, src: normUrl(f.src) || f.src })),
    ...(x.logo ? { logo: { ...x.logo, url: normUrl(x.logo.url) || x.logo.url } } : {}),
  };
}

export async function extract(html: string, pageUrl: string): Promise<Extracted> {
  return normaliseExtracted((await callPython('extract', { html, url: pageUrl })).result as Extracted);
}

/** Merge several JSON-LD blocks into one text for validation. */
export function combineJsonld(blocks: string[]): string {
  if (!blocks.length) return '';
  if (blocks.length === 1) return blocks[0];
  const parsed = blocks.map((b) => { try { return JSON.parse(b); } catch { return null; } });
  if (parsed.some((p) => p === null)) return blocks.join('\n'); // keep raw so the syntax error is reported
  const graph = parsed.flatMap((p) => (Array.isArray(p) ? p : Array.isArray(p['@graph']) ? p['@graph'] : [p])).map((n: Record<string, unknown>) => {
    const { ['@context']: _c, ...rest } = n; void _c; return rest;
  });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2);
}
