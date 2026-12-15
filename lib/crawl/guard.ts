// SSRF guard: public http(s) only; block localhost, private/internal ranges, cloud metadata,
// credentials in URLs and non-default ports. Applied to the entered URL and to every redirect hop.
import ipaddr from 'ipaddr.js';

export class BlockedUrlError extends Error {
  constructor(public reason: string) { super(reason); this.name = 'BlockedUrlError'; }
}

const BLOCKED_HOST_RE = /(^|\.)(localhost|local|internal|intranet|corp|home|lan|localdomain|home\.arpa)$/i;
const METADATA_HOSTS = new Set(['metadata.google.internal', 'metadata', 'instance-data', 'instance-data.ec2.internal']);

/** True only for globally routable unicast addresses. */
export function isPublicIp(ip: string): boolean {
  if (!ipaddr.isValid(ip)) return false;
  let a = ipaddr.parse(ip);
  if (a.kind() === 'ipv6' && (a as ipaddr.IPv6).isIPv4MappedAddress()) a = (a as ipaddr.IPv6).toIPv4Address();
  return a.range() === 'unicast';
}

/** Validates a URL's shape (no DNS). Throws BlockedUrlError. */
export function checkUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(raw); } catch { throw new BlockedUrlError('Not a valid URL.'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new BlockedUrlError('Only http and https URLs can be crawled.');
  if (u.username || u.password) throw new BlockedUrlError('URLs with credentials are not allowed.');
  if (u.port && !((u.protocol === 'https:' && u.port === '443') || (u.protocol === 'http:' && u.port === '80')))
    throw new BlockedUrlError('Only the default ports (80/443) can be crawled.');
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '');
  if (!host) throw new BlockedUrlError('Missing host.');
  if (ipaddr.isValid(host)) {
    if (!isPublicIp(host)) throw new BlockedUrlError('Private, local or reserved IP addresses are blocked.');
  } else {
    // Also reject numeric shorthands like "2130706433" or "0x7f.1" that some resolvers treat as IPs.
    if (/^[0-9.]+$/.test(host) || /^0x[0-9a-f.]+$/i.test(host)) throw new BlockedUrlError('Numeric host names are blocked.');
    if (!host.includes('.') || BLOCKED_HOST_RE.test(host) || METADATA_HOSTS.has(host)) throw new BlockedUrlError('Local or internal host names are blocked.');
  }
  u.hash = '';
  return u;
}

/** Same site: identical host, or the www./bare variant of it. */
export function sameSite(a: string, b: string) {
  const strip = (h: string) => h.toLowerCase().replace(/^www\./, '');
  return strip(new URL(a).hostname) === strip(new URL(b).hostname);
}
