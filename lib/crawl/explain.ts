// Plain-language reasons why a site or page could not be reached. Shown in the audit, the generator and
// competitor analysis, so the analyst knows whether to fix the URL, the network, or accept the site's block.
import { BlockedUrlError } from './guard';

const HTTP: Record<number, string> = {
  400: 'the site rejected the request as malformed',
  401: 'the page requires a login (no credentials are sent)',
  403: 'the site refused access to automated requests (HTTP 403 Forbidden)',
  404: 'the page does not exist (HTTP 404 Not Found); check the URL',
  405: 'the site does not allow this kind of request',
  406: 'the site refused to return an HTML page',
  408: 'the site timed out waiting for the request',
  410: 'the page has been removed (HTTP 410 Gone)',
  429: 'the site is rate-limiting requests (HTTP 429 Too Many Requests); try again later or lower the page limit',
  451: 'the page is unavailable for legal reasons in this region (HTTP 451)',
  500: 'the site had an internal server error (HTTP 500)',
  502: 'the site\'s gateway returned an error (HTTP 502)',
  503: 'the site is unavailable or blocking automated requests (HTTP 503)',
  504: 'the site\'s gateway timed out (HTTP 504)',
};

/** Bot-protection / challenge pages (Cloudflare, Akamai, Imperva, PerimeterX, DataDome). */
export function botWall(body: string): string | null {
  const b = body.slice(0, 30000);
  if (/cf-chl|challenge-platform|<title>Just a moment|Attention Required! \| Cloudflare|cf-ray/i.test(b)) return 'Cloudflare bot protection';
  if (/Access Denied[\s\S]{0,400}Reference #|akamai|edgesuite/i.test(b)) return 'Akamai bot protection';
  if (/Incapsula|_Incapsula_Resource|imperva/i.test(b)) return 'Imperva bot protection';
  if (/px-captcha|perimeterx|_pxhd/i.test(b)) return 'PerimeterX bot protection';
  if (/datadome/i.test(b)) return 'DataDome bot protection';
  if (/captcha/i.test(b) && b.length < 20000) return 'a CAPTCHA check';
  return null;
}

/** Reason for an HTTP error status, using the response body to recognise bot protection. */
export function explainStatus(status: number, body = ''): string {
  const wall = botWall(body);
  const base = HTTP[status] ?? (status >= 500 ? `the site returned a server error (HTTP ${status})` : `the site returned HTTP ${status}`);
  if (wall && [403, 429, 503, 401, 406].includes(status))
    return `HTTP ${status}: the site is protected by ${wall}, which blocks automated crawlers. The page cannot be audited from here; ask the site owner to allow the crawler, or check the page manually.`;
  return `HTTP ${status}: ${base}.`;
}

const CODE: Record<string, string> = {
  ENOTFOUND: 'the domain name could not be found (DNS lookup failed). Check the spelling, or whether the site exists',
  EAI_AGAIN: 'the domain name could not be resolved right now (temporary DNS failure). Try again',
  ECONNREFUSED: 'the server refused the connection',
  ECONNRESET: 'the site closed the connection (it may block automated requests)',
  EPIPE: 'the site closed the connection (it may block automated requests)',
  ETIMEDOUT: 'the server did not respond in time',
  EHOSTUNREACH: 'the server cannot be reached from this network',
  ENETUNREACH: 'the network to this server is unreachable',
  UND_ERR_CONNECT_TIMEOUT: 'the server did not accept the connection in time',
  UND_ERR_HEADERS_TIMEOUT: 'the server accepted the connection but did not answer in time',
  UND_ERR_BODY_TIMEOUT: 'the server stopped sending the page part-way',
  UND_ERR_SOCKET: 'the site closed the connection (it may block automated requests)',
  CERT_HAS_EXPIRED: 'the site\'s security certificate has expired',
  DEPTH_ZERO_SELF_SIGNED_CERT: 'the site uses a self-signed security certificate',
  SELF_SIGNED_CERT_IN_CHAIN: 'the site\'s security certificate chain is not trusted',
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'the site\'s security certificate cannot be verified',
  ERR_TLS_CERT_ALTNAME_INVALID: 'the site\'s security certificate does not match the domain name',
  EPROTO: 'the secure (TLS) connection failed',
};

/** Reason for a thrown fetch error (network, DNS, TLS, proxy, timeout, guard). */
export function explainError(e: unknown): string {
  if (e instanceof BlockedUrlError) return e.reason;
  const err = e as { name?: string; message?: string; code?: string; cause?: unknown };
  const chain: { message?: string; code?: string }[] = [];
  for (let c: unknown = err, i = 0; c && i < 5; i++, c = (c as { cause?: unknown }).cause) chain.push(c as { message?: string; code?: string });
  const text = chain.map((c) => c.message ?? '').join(' | ');
  const proxy = text.match(/Proxy response \((\d{3})\)/);
  if (proxy)
    return proxy[1] === '403' || proxy[1] === '407'
      ? 'the network this app runs on does not allow this host (the outbound proxy refused the connection). Allow the host in the network settings of the environment running the app, or run the app on a network that can reach it.'
      : `the outbound proxy could not connect to this host (proxy HTTP ${proxy[1]}).`;
  for (const c of chain) if (c.code && CODE[c.code]) return `${CODE[c.code]}.`;
  if (/certificate|self.signed|SSL|TLS/i.test(text)) return 'the secure (TLS) connection failed: the site\'s certificate could not be verified.';
  if (/timed? ?out|abort/i.test(text)) return 'the server did not respond in time.';
  const code = chain.find((c) => c.code)?.code;
  const msg = chain.map((c) => c.message).filter((m) => m && m !== 'fetch failed').pop();
  return `network error${code ? ` (${code})` : ''}${msg ? `: ${msg}` : ''}. The site could not be reached.`;
}
