// robots.txt: 404 = everything allowed; 5xx / unreachable = nothing allowed (conservative, as Google does).
import robotsParser from 'robots-parser';
import { safeFetch, type FetchOptions } from './fetch';
import { config } from '../config';
import { explainError } from './explain';

/** `unreachable`: the site itself could not be reached (not a robots.txt rule); the plain-language reason. */
export type Robots = { isAllowed: (url: string) => boolean; sitemaps: string[]; note: string; unreachable?: string };

export async function loadRobots(origin: string, o: FetchOptions = {}): Promise<Robots> {
  const url = `${origin}/robots.txt`;
  const ua = config.userAgent().split('/')[0];
  try {
    const r = await safeFetch(url, { ...o, scopeUrl: origin, accept: 'text/plain,*/*' });
    if (r.status >= 400 && r.status < 500) return { isAllowed: () => true, sitemaps: [], note: `robots.txt not found (${r.status}); all paths allowed.` };
    if (r.status >= 500) return { isAllowed: () => false, sitemaps: [], note: `robots.txt returned ${r.status}; crawling stopped to be safe.` };
    const p = robotsParser(url, r.body);
    return { isAllowed: (u) => p.isAllowed(u, ua) !== false, sitemaps: p.getSitemaps(), note: 'robots.txt respected.' };
  } catch (e) {
    const why = explainError(e);
    return { isAllowed: () => false, sitemaps: [], unreachable: why, note: `The site could not be reached: ${why} Nothing was crawled.` };
  }
}
