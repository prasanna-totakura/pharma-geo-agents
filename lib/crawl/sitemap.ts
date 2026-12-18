// Sitemap discovery, implemented in Python (crawler/sitemap.py): robots Sitemap: lines, else /sitemap.xml.
// Follows sitemap indexes and reads .gz sitemaps; same-site URLs only.
import { config } from '../config';
import { callPython, normUrl } from './python';
import { pyOpts, type FetchOptions } from './fetch';

export async function sitemapUrls(origin: string, fromRobots: string[], limit: number, o: FetchOptions = {}): Promise<{ urls: string[]; notes: string[] }> {
  const r = (await callPython('sitemap', { origin, fromRobots, limit, ua: config.userAgent(), opts: pyOpts(o) }, 180_000)).result as { urls: string[]; notes: string[] };
  return { urls: [...new Set(r.urls.map(normUrl).filter(Boolean))], notes: r.notes };
}
