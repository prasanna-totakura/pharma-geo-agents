// Page extraction with cheerio. Every value keeps a CSS selector so it can be traced and verified.
// Crawled text is untrusted data: it is stored and matched, never executed or followed as instructions.
import { load, type CheerioAPI } from 'cheerio';
import type { AnyNode, Element } from 'domhandler';

export type Segment = { id: string; selector: string; text: string; tag: string };
export type Extracted = {
  title: string; h1: string; h1Count: number; canonical: string; metaDescription: string; siteName: string; noindex: boolean;
  /** Visible H1s (hidden modals and exit interstitials excluded). */
  h1s: string[];
  text: string; segments: Segment[];
  crumbs: { name: string; url: string }[];
  faq: { q: string; a: string; selector: string }[];
  jsonld: string[]; links: string[];
  /** Links to label documents (PI, Medication Guide, IFU, SmPC, PIL) by their visible anchor text. Library H7. */
  docLinks?: { name: string; url: string; selector: string }[];
  hasPasswordField: boolean; iframes: { src: string; title: string; selector: string }[];
  logo?: { url: string; selector: string };
};

/** Anchor text naming a label document (whole label, not a sentence). */
export const DOC_RE = /^(?:(?:full |u\.s\. |us )?prescribing information|medication guide|patient information(?: leaflet)?|instructions for use|summary of product characteristics|smpc|patient package insert|package leaflet|important facts(?: about [\w®™ -]+)?|brief summary(?: of (?:prescribing|important) information)?)(?: (?:and|&) (?:medication guide|patient information|instructions for use))?$/i;
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Short, stable-enough CSS path: nearest #id ancestor, then tag:nth-of-type steps. */
export function selectorOf($: CheerioAPI, el: AnyNode): string {
  const parts: string[] = [];
  let cur: Element | null = el as Element;
  while (cur && cur.type === 'tag' && cur.name !== 'html' && parts.length < 6) {
    const id = cur.attribs?.id;
    if (id && /^[A-Za-z][\w-]*$/.test(id)) { parts.unshift(`#${id}`); break; }
    const parent = cur.parent as Element | null;
    const same = parent && parent.children ? parent.children.filter((c) => c.type === 'tag' && (c as Element).name === cur!.name) : [];
    parts.unshift(same.length > 1 ? `${cur.name}:nth-of-type(${same.indexOf(cur) + 1})` : cur.name);
    cur = parent && parent.type === 'tag' ? parent : null;
  }
  return parts.join(' > ');
}

export function extract(html: string, pageUrl: string): Extracted {
  const $ = load(html);
  const abs = (h?: string) => { try { return h ? new URL(h, pageUrl).toString() : ''; } catch { return ''; } };
  const jsonld = $('script[type="application/ld+json"]').map((_, e) => $(e).text().trim()).get().filter(Boolean);
  const title = clean($('title').first().text());
  const iframes = $('iframe[src]').map((_, e) => ({ src: abs($(e).attr('src')), title: clean($(e).attr('title') ?? ''), selector: selectorOf($, e) })).get();
  const logoEl = $('header img[alt*="logo" i], img[class*="logo" i], a[class*="logo" i] img').first();
  const logo = logoEl.length ? { url: abs(logoEl.attr('src')), selector: selectorOf($, logoEl[0]) } : undefined;
  const hasPasswordField = $('input[type="password"]').length > 0;
  const docLinks: NonNullable<Extracted['docLinks']> = [];
  $('a[href]').each((_, e) => {
    const name = clean($(e).text()).replace(/\s*[(\[]?pdf[)\]]?$/i, '');
    const url = abs($(e).attr('href')).replace(/#.*$/, '');
    if (!/^https?:/.test(url) || name.length > 80 || docLinks.some((d) => d.url === url)) return;
    if (DOC_RE.test(name)) docLinks.push({ name, url, selector: selectorOf($, e) });
  });
  const links = [...new Set($('a[href]').map((_, e) => abs($(e).attr('href'))).get().filter((u) => /^https?:/.test(u)).map((u) => u.replace(/#.*$/, '')))];

  // Hidden dialogs, modals and "you are now leaving / HCP site" interstitials are not page content:
  // they must not drive classification (e.g. an exit modal saying "a website for healthcare professionals").
  $('script, style, noscript, template, svg, [hidden], [aria-hidden="true"]').remove();
  removeOverlays($);

  // Breadcrumb: visible trail only.
  const crumbs: Extracted['crumbs'] = [];
  const bc = $('nav[aria-label*="readcrumb" i], [class*="breadcrumb" i], ol[itemtype*="BreadcrumbList"]').first();
  if (bc.length) {
    bc.find('li, a').each((_, e) => {
      const $e = $(e);
      if (e.type === 'tag' && (e as Element).name === 'li' && $e.find('a').length) return; // the <a> inside is visited
      const name = clean($e.text());
      if (name && name.length < 80 && !crumbs.some((c) => c.name === name)) crumbs.push({ name, url: abs($e.attr('href')) || abs($e.find('a').attr('href')) || pageUrl });
    });
  }

  // FAQ: <details><summary>, <dt>/<dd>, or question headings followed by an answer.
  const faq: Extracted['faq'] = [];
  $('details').each((_, e) => {
    const q = clean($(e).find('summary').first().text());
    const a = clean($(e).clone().find('summary').remove().end().text());
    if (q.endsWith('?') && a) faq.push({ q, a, selector: selectorOf($, e) });
  });
  $('dt').each((_, e) => {
    const q = clean($(e).text()); const a = clean($(e).next('dd').text());
    if (q.endsWith('?') && a) faq.push({ q, a, selector: selectorOf($, e) });
  });
  $('h2, h3, h4, button').each((_, e) => {
    const q = clean($(e).text());
    if (!q.endsWith('?') || q.length > 200 || faq.some((f) => f.q === q)) return;
    const a = clean($(e).nextUntil('h2, h3, h4, button').filter('p, ul, ol, div').first().text());
    if (a) faq.push({ q, a, selector: selectorOf($, e) });
  });

  // Visible text and segments (scripts, styles, hidden elements and overlays already excluded).
  const segments: Segment[] = [];
  $('body').find('h1, h2, h3, h4, p, li, td, th, dt, dd, figcaption, blockquote, summary, footer small, footer p').each((_, e) => {
    if (segments.length >= 400) return;
    const $e = $(e);
    if ((e as Element).name === 'li' && $e.find('p, li').length) return;
    const t = clean($e.text());
    if (t.length < 2) return;
    segments.push({ id: `s${segments.length + 1}`, selector: selectorOf($, e), text: t.slice(0, 600), tag: (e as Element).name });
  });
  const text = clean($('body').text()).slice(0, 60_000);
  return {
    title, h1: clean($('h1').first().text()), h1Count: $('h1').length, h1s: $('h1').map((_, e) => clean($(e).text())).get().filter(Boolean),
    canonical: abs($('link[rel="canonical"]').attr('href')), metaDescription: clean($('meta[name="description"]').attr('content') ?? ''),
    siteName: clean($('meta[property="og:site_name"]').attr('content') ?? ''),
    noindex: /noindex/i.test($('meta[name="robots"]').attr('content') ?? ''),
    text, segments, crumbs, faq: faq.slice(0, 50), jsonld, links, docLinks: docLinks.slice(0, 10), hasPasswordField, iframes, logo,
  };
}

const OVERLAY_SEL = [
  '[role="dialog"]', '[role="alertdialog"]', '[aria-modal="true"]', 'dialog',
  '[class*="modal" i]', '[id*="modal" i]', '[class*="interstitial" i]', '[id*="interstitial" i]',
  '[class*="popup" i]', '[id*="popup" i]', '[class*="lightbox" i]', '[id*="leaving" i]', '[class*="leaving" i]',
  '[class*="exit-ramp" i]', '[class*="speedbump" i]', '[id*="speedbump" i]',
].join(', ');
const EXIT_TEXT = /\b(you are (now )?(about to )?(leav|go)ing|you are about to (go|leave)|leaving (this|the) (site|website)|are you a (u\.s\. )?health ?care professional)/i;

/** Remove overlays: modal/dialog containers and short exit or HCP-gate interstitials (never the whole page). */
export function removeOverlays($: CheerioAPI) {
  $(OVERLAY_SEL).each((_, e) => {
    const name = (e as Element).name;
    if (name === 'body' || name === 'html' || name === 'main') return;
    if (clean($(e).text()).length > 4000) return; // a big container is page content, not an overlay
    $(e).remove();
  });
  $('div, section, aside').each((_, e) => {
    const $e = $(e); const t = clean($e.text());
    if (t.length < 600 && EXIT_TEXT.test(t) && $e.find('a, button').length && !$e.find('main, article').length) $e.remove();
  });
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
