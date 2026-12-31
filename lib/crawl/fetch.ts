// Safe fetcher, implemented in Python (crawler/fetch.py): overall timeout, size cap, manual redirects with
// every hop re-checked, no cookies or credentials sent, connect-time IP check without a proxy.
import { config } from '../config';
import { BlockedUrlError } from './guard';
import { callPython, normUrl } from './python';

export type FetchResult = {
  url: string; finalUrl: string; status: number; contentType: string; body: string;
  redirects: string[]; loginGated: boolean;
};

export type FetchOptions = {
  timeoutMs?: number; maxBytes?: number; scopeUrl?: string; accept?: string;
  /** Tests only: allow loopback (fixture server). Never set from user input or env. */
  allowPrivateForTests?: boolean;
};

/** Error for a page or site that could not be reached; `message` is the plain-language reason. */
export class CrawlError extends Error {
  constructor(msg: string) { super(msg); this.name = 'CrawlError'; }
}

export const pyOpts = (o: FetchOptions = {}) => ({ timeoutMs: o.timeoutMs, maxBytes: o.maxBytes, allowPrivateForTests: !!o.allowPrivateForTests });

export async function safeFetch(raw: string, o: FetchOptions = {}): Promise<FetchResult> {
  const r = await callPython('fetch', { url: raw, scope: o.scopeUrl, accept: o.accept, ua: config.userAgent(), opts: pyOpts(o) });
  if (!r.ok) throw r.blocked ? new BlockedUrlError(String(r.reason)) : new CrawlError(String(r.reason));
  const f = r.result as FetchResult;
  return { ...f, finalUrl: normUrl(f.finalUrl) || f.finalUrl, redirects: f.redirects.map((u) => normUrl(u) || u) };
}
