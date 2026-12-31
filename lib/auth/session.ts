// Password gate. Cookie value = HMAC-SHA256(APP_PASSWORD, label). Web Crypto: works in the proxy and in routes.
export const COOKIE = 'si_session';
const LABEL = 'schema-intelligence-session-v1';

async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const gateMode = (): 'on' | 'closed' | 'off' => {
  if (process.env.APP_PASSWORD) return 'on';
  // On by default: without a password, production is closed; local dev runs open with a visible warning.
  return process.env.NODE_ENV === 'production' && process.env.ALLOW_NO_PASSWORD !== 'true' ? 'closed' : 'off';
};

export const sessionToken = () => hmacHex(process.env.APP_PASSWORD ?? '', LABEL);

export async function validSession(cookie: string | undefined) {
  if (!cookie || !process.env.APP_PASSWORD) return false;
  const expected = await sessionToken();
  if (cookie.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < cookie.length; i++) diff |= cookie.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

export async function passwordMatches(input: string) {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return false;
  const [a, b] = await Promise.all([hmacHex('cmp', input), hmacHex('cmp', pw)]);
  return a === b;
}
