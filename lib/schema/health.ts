// Schema health (Part C): one weighted score per page, built from the rule categories (config/rules.json).
//   Tier score  = correct ÷ expected items in that tier (Must-have, Should-have, Optional).
//   Page score  = Σ tier score × tier weight (Must 60 / Should 30 / Optional 10, from config).
//                 A tier with nothing expected drops out and its weight is shared by the others in proportion.
//   Site score  = average of the page scores.
// Conditional items count as Must-have once their condition is met; approved Restricted items count in their tier.
// Blocked items (Not allowed present, Restricted without approval) are not scored: they are a gate, shown next to the score.
import { evaluate, TIER_WEIGHTS, type RowState, type Tier } from './rules';
import { envFor } from './coverage';
import { extractScript } from './jsonld';
import type { PageContext } from './types';

export type HealthState = RowState;
export type HealthRow = {
  key: string; label: string; type: string; prop: string; category: string; tier: Tier | null;
  state: HealthState; value: string; found: string; source: string; why?: string; site: boolean;
};
export type TierScore = { tier: Tier; weight: number; effWeight: number; expected: number; correct: number; wrong: number; missing: number; score: number | null };
/** Bumped when stored page health/findings change shape; older audits are recomputed on first view. */
export const HEALTH_VERSION = 7;
export type Health = {
  v?: number; rows: HealthRow[]; tiers: TierScore[];
  /** Weighted score, 0–100 (null: nothing expected). */
  pct: number | null;
  expected: number; correct: number; wrong: number; missing: number;
  /** Gate, shown next to the score: Blocked items and items waiting for MLR approval. */
  blocked: number; needsApproval: number;
  broken: boolean;
};
export const TIERS: Tier[] = ['must', 'should', 'optional'];
export const TIER_LABEL: Record<Tier, string> = { must: 'Must-have', should: 'Should-have', optional: 'Optional' };

/** Weighted score from per-tier counts. Exported for the worked example and tests. */
export function weighted(counts: Record<Tier, { expected: number; correct: number }>, weights: Record<Tier, number> = TIER_WEIGHTS): { tiers: TierScore[]; pct: number | null } {
  const live = TIERS.filter((t) => counts[t].expected > 0);
  const total = live.reduce((n, t) => n + weights[t], 0);
  const tiers = TIERS.map((t) => {
    const c = counts[t], score = c.expected ? c.correct / c.expected : null;
    return { tier: t, weight: weights[t], effWeight: score == null || !total ? 0 : (weights[t] / total) * 100, expected: c.expected, correct: c.correct, wrong: 0, missing: 0, score };
  });
  return { tiers, pct: live.length && total ? Math.round(tiers.reduce((n, t) => n + (t.score ?? 0) * t.effWeight, 0)) : null };
}

export function healthOf(ctx: PageContext, markup: string, opts: { siteScope?: boolean } = {}): Health {
  let broken = false;
  if (markup?.trim()) { try { JSON.parse(extractScript(markup).body); } catch { broken = true; } }
  const env = envFor(ctx, markup, opts.siteScope !== false);
  const rows: HealthRow[] = evaluate(ctx, broken ? '' : markup, env).map((r) => ({
    key: r.id, label: r.label, type: r.item.type ?? '', prop: r.item.prop ?? '', category: r.category, tier: r.tier, state: r.state,
    value: r.expected, found: r.found, source: r.source ?? '', why: r.why, site: ['Organization', 'WebSite'].includes(r.item.type ?? ''),
  }));
  return { ...sumRows(rows), broken, v: HEALTH_VERSION };
}

export function sumRows(rows: HealthRow[]): Omit<Health, 'broken' | 'v'> {
  const counts = Object.fromEntries(TIERS.map((t) => [t, { expected: 0, correct: 0 }])) as Record<Tier, { expected: number; correct: number }>;
  const scored = rows.filter((r) => r.tier && (r.state === 'correct' || r.state === 'wrong' || r.state === 'missing'));
  for (const r of scored) { counts[r.tier!].expected++; if (r.state === 'correct') counts[r.tier!].correct++; }
  const { tiers, pct } = weighted(counts);
  for (const t of tiers) { t.wrong = scored.filter((r) => r.tier === t.tier && r.state === 'wrong').length; t.missing = scored.filter((r) => r.tier === t.tier && r.state === 'missing').length; }
  return {
    rows, tiers, pct,
    expected: scored.length, correct: scored.filter((r) => r.state === 'correct').length,
    wrong: scored.filter((r) => r.state === 'wrong').length, missing: scored.filter((r) => r.state === 'missing').length,
    blocked: rows.filter((r) => r.state === 'blocked').length, needsApproval: rows.filter((r) => r.state === 'needsApproval').length,
  };
}

export type SiteHealth = { pct: number | null; pages: number; tiers: TierScore[]; expected: number; correct: number; blocked: number; needsApproval: number };
/** Site score: the average of the page scores (pages with nothing expected are left out). Tier figures are averages too. */
export function siteHealth(pages: { id: string; health: Health }[]): SiteHealth {
  const scored = pages.filter((p) => p.health.pct != null);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const tiers = TIERS.map((t): TierScore => {
    const ts = scored.map((p) => p.health.tiers?.find((x) => x.tier === t)).filter((x): x is TierScore => !!x && x.score != null);
    const s = avg(ts.map((x) => x.score!));
    return { tier: t, weight: TIER_WEIGHTS[t], effWeight: 0, expected: ts.reduce((n, x) => n + x.expected, 0), correct: ts.reduce((n, x) => n + x.correct, 0), wrong: ts.reduce((n, x) => n + x.wrong, 0), missing: ts.reduce((n, x) => n + x.missing, 0), score: s };
  });
  const pct = avg(scored.map((p) => p.health.pct!));
  return {
    pct: pct == null ? null : Math.round(pct), pages: scored.length, tiers,
    expected: scored.reduce((n, p) => n + p.health.expected, 0), correct: scored.reduce((n, p) => n + p.health.correct, 0),
    blocked: pages.reduce((n, p) => n + (p.health.blocked ?? 0), 0), needsApproval: pages.reduce((n, p) => n + (p.health.needsApproval ?? 0), 0),
  };
}
