// robots.txt, implemented in Python with protego (crawler/robots.py): 4xx = everything allowed;
// 5xx / unreachable = nothing allowed (conservative, as Google does).
import { config } from '../config';
import { callPython } from './python';
import { pyOpts, type FetchOptions } from './fetch';

/** `unreachable`: the site itself could not be reached (not a robots.txt rule); the plain-language reason. */
export type Robots = { isAllowed: (url: string) => Promise<boolean>; sitemaps: string[]; note: string; unreachable?: string; txt: string };

type Loaded = { mode: 'all' | 'none' | 'rules'; txt: string; sitemaps: string[]; note: string; unreachable?: string };

export async function loadRobots(origin: string, o: FetchOptions = {}): Promise<Robots> {
  const ua = config.userAgent();
  const r = (await callPython('robots', { origin, ua, opts: pyOpts(o) })).result as Loaded;
  const cache = new Map<string, boolean>();
  const isAllowed = async (url: string) => {
    if (r.mode !== 'rules') return r.mode === 'all';
    if (!cache.has(url)) cache.set(url, ((await callPython('allowed', { txt: r.txt, urls: [url], ua })).result as boolean[])[0]);
    return cache.get(url)!;
  };
  return { isAllowed, sitemaps: r.sitemaps, note: r.note, txt: r.txt ?? '', ...(r.unreachable ? { unreachable: r.unreachable } : {}) };
}
