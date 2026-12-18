// Safe fetcher: timeout, size cap, manual redirects (each hop re-checked), no cookies or credentials sent.
// DNS: without a proxy, every connection's resolved IPs are checked at connect time (blocks DNS rebinding).
// Behind an HTTPS proxy (as in some sandboxes) the proxy resolves names; hostname/IP-literal checks still apply.
import dns from 'node:dns';
import { Agent, EnvHttpProxyAgent, fetch, type Dispatcher } from 'undici';
import { BlockedUrlError, checkUrl, isPublicIp, sameSite } from './guard';
import { config } from '../config';

export type FetchResult = {
  url: string; finalUrl: string; status: number; contentType: string; body: string;
  redirects: string[]; loginGated: boolean;
};

export type FetchOptions = {
  timeoutMs?: number; maxBytes?: number; scopeUrl?: string; accept?: string;
  /** Tests only: allow loopback (fixture server). Never set from user input or env. */
  allowPrivateForTests?: boolean;
};

/** Exported for tests. */
export const guardedLookup: typeof dns.lookup = ((hostname: string, options: dns.LookupOptions, cb: (e: NodeJS.ErrnoException | null, a: string | dns.LookupAddress[], f?: number) => void) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return cb(err, '');
    const list = addrs as dns.LookupAddress[];
    const bad = list.find((a) => !isPublicIp(a.address));
    if (bad) return cb(Object.assign(new BlockedUrlError(`Host resolves to a non-public address.`), { code: 'EBLOCKED' }) as NodeJS.ErrnoException, '');
    if (options.all) cb(null, list);
    else cb(null, list[0].address, list[0].family);
  });
}) as typeof dns.lookup;

let direct: Dispatcher | undefined;
let proxied: Dispatcher | undefined;
let loopback: Dispatcher | undefined;
const hasProxy = () => !!(process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy);
function dispatcher(test: boolean): Dispatcher {
  if (test) return (loopback ??= new Agent({ connect: { timeout: 10_000 } }));
  if (hasProxy()) return (proxied ??= new EnvHttpProxyAgent());
  return (direct ??= new Agent({ connect: { lookup: guardedLookup, timeout: 10_000 } }));
}

const LOGIN_PATH_RE = /\/(log-?in|sign-?in|signin|auth|sso|account\/login|oauth)(\/|$|\?)/i;

export async function safeFetch(raw: string, o: FetchOptions = {}): Promise<FetchResult> {
  try { return await fetchOnce(raw, o); }
  catch (e) {
    // Browsers upgrade http to https: when an http:// URL fails at the network level, try https:// once.
    if (/^http:\/\//i.test(raw) && !(e instanceof BlockedUrlError)) {
      try { return await fetchOnce(raw.replace(/^http:/i, 'https:'), o); } catch { /* report the original error */ }
    }
    throw e;
  }
}

async function fetchOnce(raw: string, o: FetchOptions): Promise<FetchResult> {
  const timeoutMs = o.timeoutMs ?? 10_000;
  const maxBytes = o.maxBytes ?? 3_000_000;
  const test = !!o.allowPrivateForTests;
  const check = (u: string) => (test ? new URL(u) : checkUrl(u));
  let url = check(raw).toString();
  const redirects: string[] = [];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    for (let hop = 0; hop <= 5; hop++) {
      const res = await fetch(url, {
        redirect: 'manual', signal: ctrl.signal, dispatcher: dispatcher(test),
        headers: { 'user-agent': config.userAgent(), accept: o.accept ?? 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', 'accept-language': 'en' },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        await res.body?.cancel();
        const next = new URL(res.headers.get('location')!, url).toString();
        check(next); // throws for blocked targets (SSRF after redirect)
        if (o.scopeUrl && !sameSite(next, o.scopeUrl)) {
          const n = new URL(next);
          const kind = /maint|outage|unavailable|coming-soon/i.test(n.pathname) ? ' It looks like a maintenance page: the site may be temporarily offline.'
            : res.status === 301 || res.status === 308 ? ` This is a permanent redirect (HTTP ${res.status}): the site has probably moved. To audit it, add ${n.hostname} to Domains in scope or start the audit from https://${n.hostname}/.`
            : ` To audit the target, add ${n.hostname} to Domains in scope.`;
          throw new BlockedUrlError(`Redirects outside the domain in scope (to ${n.hostname}${n.pathname === '/' ? '' : n.pathname}).${kind}`);
        }
        if (LOGIN_PATH_RE.test(new URL(next).pathname)) {
          return { url: raw, finalUrl: next, status: res.status, contentType: '', body: '', redirects: [...redirects, next], loginGated: true };
        }
        redirects.push(next);
        url = next;
        continue;
      }
      const contentType = res.headers.get('content-type') ?? '';
      let body = '';
      if (res.body) {
        const reader = res.body.getReader();
        const chunks: Uint8Array[] = [];
        let size = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > maxBytes) { await reader.cancel(); break; }
          chunks.push(value);
        }
        body = Buffer.concat(chunks).toString('utf8');
      }
      return { url: raw, finalUrl: url, status: res.status, contentType, body, redirects, loginGated: res.status === 401 || res.status === 403 && /log ?in|sign ?in/i.test(body.slice(0, 20000)) };
    }
    throw new BlockedUrlError('Too many redirects.');
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new BlockedUrlError(`Timed out after ${timeoutMs / 1000} s.`);
    const cause = (e as { cause?: Error }).cause;
    if (cause instanceof BlockedUrlError) throw cause;
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
