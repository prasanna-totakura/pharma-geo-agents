import { describe, expect, it } from 'vitest';
import { botWall, explainError, explainStatus } from '@/lib/crawl/explain';
import { BlockedUrlError } from '@/lib/crawl/guard';

const wrap = (cause: object) => Object.assign(new TypeError('fetch failed'), { cause });

describe('why a site could not be reached', () => {
  it('names DNS, refused, timeout and certificate failures', () => {
    expect(explainError(wrap({ code: 'ENOTFOUND', message: 'getaddrinfo ENOTFOUND x' }))).toMatch(/domain name could not be found/);
    expect(explainError(wrap({ code: 'ECONNREFUSED' }))).toMatch(/refused the connection/);
    expect(explainError(wrap({ code: 'UND_ERR_CONNECT_TIMEOUT' }))).toMatch(/did not accept the connection in time/);
    expect(explainError(wrap({ code: 'CERT_HAS_EXPIRED' }))).toMatch(/certificate has expired/);
  });
  it('explains an outbound proxy refusal as a network setting, not the site', () => {
    expect(explainError(wrap({ message: 'Request was cancelled.', cause: { message: 'Proxy response (403) !== 200 when HTTP Tunneling' } }))).toMatch(/network this app runs on does not allow this host/);
  });
  it('passes guard reasons through', () => {
    expect(explainError(new BlockedUrlError('Redirects outside the domain in scope (to x.com).'))).toBe('Redirects outside the domain in scope (to x.com).');
  });
  it('recognises bot protection behind 403 / 503', () => {
    const cf = '<html><head><title>Just a moment...</title></head><body><div id="cf-chl"></div></body></html>';
    expect(botWall(cf)).toBe('Cloudflare bot protection');
    expect(explainStatus(403, cf)).toMatch(/Cloudflare bot protection, which blocks automated crawlers/);
    expect(explainStatus(404)).toMatch(/does not exist/);
    expect(explainStatus(429)).toMatch(/rate-limiting/);
  });
  it('never reports "fetch failed" alone', () => {
    expect(explainError(new TypeError('fetch failed'))).not.toBe('fetch failed');
  });
});
