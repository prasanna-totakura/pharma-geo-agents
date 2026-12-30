// Schema health (audit skill): correct ÷ expected properties. NOT the diagnostic score.
// Compliance problems do not lower health; they block the page (see score.ts pageStatus).
import { fieldsFor, isGated, isPageType, SITE_TYPES } from './repository.config';
import { recommend } from './generator';
import { extractScript, nodesOf, typesOf, isRef, type JsonObj } from './jsonld';
import { nrm, toks } from './text';
import type { PageContext } from './types';

export type HealthState = 'correct' | 'wrong' | 'missing';
export type Expected = { key: string; type: string; prop: string; value: string; source: string; site: boolean; list?: string[] };
export type HealthRow = Expected & { state: HealthState; found: string; why?: string };
/** Bumped when stored page health/findings change shape; older audits are recomputed on first view. */
export const HEALTH_VERSION = 3;
export type Health = { v?: number; rows: HealthRow[]; expected: number; present: number; correct: number; wrong: number; missing: number; pct: number; coverage: number; accuracy: number | null; broken: boolean };

/** Expected = recommended types' properties that have content on the page or in the approved profile. */
export function expectedFor(ctx: PageContext): Expected[] {
  const rec = recommend(ctx);
  const types = [...new Set([...rec.primary, ...rec.supporting])];
  const out: Expected[] = [];
  const seenPage = new Set<string>();
  for (const t of types) {
    if (t === 'BreadcrumbList') {
      if (ctx.crumbs.length) out.push({ key: 'BreadcrumbList.itemListElement', type: t, prop: 'itemListElement', value: ctx.crumbs.map((c) => c.name).join(' › '), source: 'Visible breadcrumb', site: false });
      continue;
    }
    if (t === 'FAQPage' && ctx.faq.length) out.push({ key: 'FAQPage.mainEntity', type: t, prop: 'mainEntity', value: `${ctx.faq.length} visible questions`, list: ctx.faq.map((f) => f.q), source: 'Visible FAQ', site: false });
    for (const f of fieldsFor(t)) {
      if (t === 'FAQPage' && f.prop === 'mainEntity') continue;
      const e = ctx.evidence[`${t}.${f.prop}`];
      if (!e || !e.value) continue;
      if ((f.kind === 'gated' || isGated(t, f.prop)) && e.source !== 'approved') continue; // gated: only with an approved source
      if (isPageType(t)) { if (seenPage.has(f.prop)) continue; seenPage.add(f.prop); }
      out.push({ key: `${t}.${f.prop}`, type: t, prop: f.prop, value: e.value, source: e.selector, site: SITE_TYPES.includes(t) });
    }
  }
  return out;
}

function valsOf(x: unknown, ids: Record<string, JsonObj>): string[] {
  if (x == null) return [];
  if (Array.isArray(x)) return x.flatMap((y) => valsOf(y, ids));
  if (typeof x === 'object') {
    const o = x as JsonObj;
    if (isRef(o)) return ids[o['@id'] as string] ? valsOf(ids[o['@id'] as string].name, ids) : [String(o['@id'])];
    return valsOf(o.name ?? o.audienceType ?? o.text ?? o.strengthValue ?? o['@id'], ids);
  }
  return [String(x)];
}

export function healthOf(ctx: PageContext, markup: string): Health {
  const exp = expectedFor(ctx);
  let o: unknown = null;
  let broken = false;
  if (markup?.trim()) { try { o = JSON.parse(extractScript(markup).body); } catch { broken = true; } }
  const nodes = o ? nodesOf(o).map((x) => x.n) : [];
  const ids: Record<string, JsonObj> = {};
  for (const n of nodes) if (typeof n['@id'] === 'string' && Object.keys(n).length > 1 && !ids[n['@id'] as string]) ids[n['@id'] as string] = n;
  const typeOk = (n: JsonObj, t: string) => { const ty = typesOf(n); return isPageType(t) ? ty.some(isPageType) : ty.includes(t); };
  const rows: HealthRow[] = exp.map((e) => {
    if (e.list) {
      const qs = nodes.filter((n) => typesOf(n).includes('Question')).map((n) => String(n.name ?? ''));
      if (!qs.length) return { ...e, state: 'missing', found: '' };
      const vis = new Set(e.list.map(nrm));
      const hidden = qs.filter((q) => !vis.has(nrm(q)));
      const absent = e.list.filter((q) => !qs.map(nrm).includes(nrm(q)));
      return hidden.length || absent.length
        ? { ...e, state: 'wrong', found: `${qs.length} questions in the schema`, why: [hidden.length && `${hidden.length} not visible on the page`, absent.length && `${absent.length} visible question(s) missing`].filter(Boolean).join('; ') }
        : { ...e, state: 'correct', found: `${qs.length} questions in the schema` };
    }
    const cand = nodes.filter((n) => typeOk(n, e.type) && n[e.prop] != null);
    if (!cand.length) return { ...e, state: 'missing', found: '' };
    if (e.prop === 'itemListElement') return { ...e, state: 'correct', found: `${([] as unknown[]).concat(cand[0].itemListElement).length} breadcrumb items` };
    const vals = cand.flatMap((n) => valsOf(n[e.prop], ids));
    const byId: Record<string, Set<string>> = {};
    for (const n of cand) if (typeof n['@id'] === 'string') (byId[n['@id']] ??= new Set()).add(nrm(valsOf(n[e.prop], ids).join('|')));
    if (Object.values(byId).some((s) => s.size > 1)) return { ...e, state: 'wrong', found: vals.join(' / '), why: 'Same entity defined twice with different values' };
    const have = new Set(vals.flatMap((v) => toks(v.replace(/^https?:\/\/schema\.org\//, ''))));
    const ok = toks(e.value).every((w) => have.has(w));
    return { ...e, state: ok ? 'correct' : 'wrong', found: vals.join(', '), why: ok ? undefined : 'Does not match the page' };
  });
  return { ...sumRows(rows), broken, v: HEALTH_VERSION };
}

export function sumRows(rows: HealthRow[]) {
  const n = rows.length, correct = rows.filter((r) => r.state === 'correct').length, present = rows.filter((r) => r.state !== 'missing').length;
  return { rows, expected: n, present, correct, wrong: present - correct, missing: n - present, pct: n ? Math.round((correct / n) * 100) : 0, coverage: n ? Math.round((present / n) * 100) : 0, accuracy: present ? Math.round((correct / present) * 100) : null };
}

/** Site score: Organization/WebSite properties counted once for the domain (best result on any page). */
export function siteHealth(pages: { id: string; health: Health }[]) {
  const rank: Record<HealthState, number> = { correct: 2, wrong: 1, missing: 0 };
  const site: Record<string, HealthRow & { pageId: string }> = {};
  const rows: (HealthRow & { pageId: string })[] = [];
  for (const p of pages) for (const r of p.health.rows) {
    if (r.site) { if (!site[r.key] || rank[r.state] > rank[site[r.key].state]) site[r.key] = { ...r, pageId: p.id }; }
    else rows.push({ ...r, pageId: p.id });
  }
  return { ...sumRows([...Object.values(site), ...rows]), siteRows: Object.values(site) };
}
