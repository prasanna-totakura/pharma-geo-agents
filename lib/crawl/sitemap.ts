// Sitemap discovery: robots Sitemap: lines, else /sitemap.xml. Follows one level of sitemap index.
import { load } from 'cheerio';
import { safeFetch, type FetchOptions } from './fetch';
import { sameSite } from './guard';

export async function sitemapUrls(origin: string, fromRobots: string[], limit: number, o: FetchOptions = {}): Promise<{ urls: string[]; notes: string[] }> {
  const out = new Set<string>();
  const notes: string[] = [];
  const queue = (fromRobots.length ? fromRobots : [`${origin}/sitemap.xml`]).filter((s) => { try { return sameSite(s, origin); } catch { return false; } }).slice(0, 5);
  let fetched = 0;
  while (queue.length && out.size < limit * 4 && fetched < 8) {
    const sm = queue.shift()!;
    fetched++;
    try {
      const r = await safeFetch(sm, { ...o, scopeUrl: origin, accept: 'application/xml,text/xml,*/*' });
      if (r.status !== 200) { notes.push(`Sitemap ${new URL(sm).pathname} returned HTTP ${r.status}${r.status === 403 ? ' (blocked)' : ''}.`); continue; }
      const $ = load(r.body, { xml: true });
      $('sitemap > loc').each((_, e) => { const u = $(e).text().trim(); if (u && sameSite(u, origin)) queue.push(u); });
      $('url > loc').each((_, e) => { const u = $(e).text().trim(); try { if (u && sameSite(u, origin)) out.add(new URL(u).toString()); } catch {} });
    } catch (e) { notes.push(`Sitemap ${sm} could not be read (${(e as Error).message}).`); }
  }
  return { urls: [...out], notes };
}
