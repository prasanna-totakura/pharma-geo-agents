// Text normalisation used by matching (health score, validator content checks).
export const nrm = (s: unknown) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/https?:\/\/schema\.org\//g, '')
    .replace(/[–—]/g, '-')
    .replace(/[®™©]/g, '') // ® ™ ©
    .replace(/\s+/g, ' ')
    .trim();

export const toks = (s: unknown) =>
  nrm(s)
    .split(/[\s,;()|]+/)
    .map((w) => w.replace(/^[^a-z0-9]+|[^a-z0-9/]+$/g, ''))
    .filter((w) => /[a-z0-9]/.test(w));

/** Every token of `needle` appears in `hay` (order-free). */
export const tokensIn = (needle: unknown, hay: unknown) => {
  const h = new Set(toks(hay));
  const n = toks(needle);
  return n.length > 0 && n.every((w) => h.has(w));
};

/** Two values agree when one's tokens are contained in the other's. */
export const valuesAgree = (a: unknown, b: unknown) => tokensIn(a, b) || tokensIn(b, a);

/** Split a list value on ; or , (but not commas inside parentheses). */
export const splitList = (v: unknown) =>
  String(v ?? '')
    .split(/;|,(?![^(]*\))/)
    .map((x) => x.trim())
    .filter(Boolean);

export const short = (s: unknown, n = 80) => {
  const t = String(s ?? '');
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
};
