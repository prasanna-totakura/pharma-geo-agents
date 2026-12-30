// What differs from the current schema (final UI markupDelta / lineDiff). Pure.
import { topNodes, typesOf, type JsonObj } from './jsonld';
import { isPageType } from './repository.config';

export type Delta =
  | { kind: 'entity'; ty: string; n: number } | { kind: 'retype'; ty: string; from: string }
  | { kind: 'add'; ty: string; p: string; to: string } | { kind: 'change'; ty: string; p: string; from: string; to: string }
  | { kind: 'remove'; ty: string; p: string; from: string } | { kind: 'drop'; ty: string };

const shortV = (v: unknown): string => {
  if (v == null) return '';
  if (Array.isArray(v)) return `${v.length} item${v.length === 1 ? '' : 's'}`;
  if (typeof v === 'object') { const o = v as JsonObj; if (o['@id'] && Object.keys(o).length === 1) return `→ ${String(o['@id']).replace(/^https?:\/\/[^/]+/, '')}`; return String(o.name ?? o.audienceType ?? o['@type'] ?? '{…}'); }
  const s = String(v).replace('https://schema.org/', '');
  return s.length > 48 ? `${s.slice(0, 46)}…` : s;
};

function entMap(text: string): Record<string, { ty: string; props: JsonObj }> | null {
  let o: unknown;
  try { o = JSON.parse(text); } catch { return null; }
  const m: Record<string, { ty: string; props: JsonObj }> = {};
  for (const n of topNodes(o)) {
    const ty = typesOf(n)[0];
    if (!ty) continue;
    const key = isPageType(ty) ? 'Page' : ty;
    if (m[key]) continue;
    const props: JsonObj = {};
    for (const k of Object.keys(n)) if (!k.startsWith('@')) props[k] = n[k];
    m[key] = { ty, props };
  }
  return m;
}

/** Property-level changes from `a` (live) to `b` (proposed). null when `b` does not parse. */
export function markupDelta(a: string, b: string): Delta[] | null {
  const A = a?.trim() ? entMap(a) ?? {} : {}, B = entMap(b);
  if (!B) return null;
  const out: Delta[] = [];
  for (const k of Object.keys(B)) {
    const nb = B[k], na = A[k];
    if (!na) { out.push({ kind: 'entity', ty: nb.ty, n: Object.keys(nb.props).length }); continue; }
    if (na.ty !== nb.ty) out.push({ kind: 'retype', ty: nb.ty, from: na.ty });
    for (const p of Object.keys(nb.props)) {
      if (na.props[p] === undefined) out.push({ kind: 'add', ty: nb.ty, p, to: shortV(nb.props[p]) });
      else if (JSON.stringify(na.props[p]) !== JSON.stringify(nb.props[p])) out.push({ kind: 'change', ty: nb.ty, p, from: shortV(na.props[p]), to: shortV(nb.props[p]) });
    }
    for (const p of Object.keys(na.props)) if (nb.props[p] === undefined) out.push({ kind: 'remove', ty: nb.ty, p, from: shortV(na.props[p]) });
  }
  for (const k of Object.keys(A)) if (!B[k]) out.push({ kind: 'drop', ty: A[k].ty });
  return out;
}

/** Line diff (LCS) for "Show changes". */
export function lineDiff(a: string, b: string): ['' | 'a' | 'r', string][] {
  const A = a.split('\n'), B = b.split('\n'), m = A.length, n = B.length;
  if (m * n > 4_000_000) return [...A.map((l) => ['r', l] as ['r', string]), ...B.map((l) => ['a', l] as ['a', string])];
  const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: ['' | 'a' | 'r', string][] = [];
  let i = 0, j = 0;
  while (i < m && j < n) { if (A[i] === B[j]) { out.push(['', A[i]]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push(['r', A[i++]]); else out.push(['a', B[j++]]); }
  while (i < m) out.push(['r', A[i++]]);
  while (j < n) out.push(['a', B[j++]]);
  return out;
}
