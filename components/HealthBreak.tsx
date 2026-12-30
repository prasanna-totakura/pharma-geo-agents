'use client';
// "How this score is calculated" (Part C): weighted tiers from the rule categories, Blocked shown separately.
import { useState } from 'react';
import { TIER_LABEL, weighted, type Health, type HealthRow, type SiteHealth, type TierScore } from '@/lib/schema/health';
import { TIER_WEIGHTS } from '@/lib/schema/rules';
import { Modal } from './Overlay';

const HST: Record<string, [string, string]> = {
  correct: ['ok', 'Correct'], wrong: ['critical', 'Present but wrong'], missing: ['n', 'Missing'],
  blocked: ['blk', 'Blocked'], needsApproval: ['high', 'Needs MLR approval'],
};
const CAT: Record<string, string> = { must: 'Must-have', should: 'Should-have', optional: 'Optional', conditional: 'Conditional', restricted: 'Restricted', notAllowed: 'Not allowed' };
type SitePage = { id: string; path: string; pageType: string; health: Health | null };
const pctOf = (t: TierScore) => (t.score == null ? '–' : `${Math.round(t.score * 100)}%`);

/** Score, per-tier scores and the Blocked gate, side by side. Used on the audit, the drawer and the generator. */
export function TierScores({ h, site }: { h: { pct: number | null; tiers?: TierScore[]; blocked?: number; needsApproval?: number }; site?: boolean }) {
  const gate = (h.blocked ?? 0) + (h.needsApproval ?? 0);
  return (
    <div className="tiers">
      <div className="tmain"><b>{h.pct == null ? '–' : `${h.pct}%`}</b><span>{site ? 'Website score' : 'Schema health'}</span></div>
      {(h.tiers ?? []).map((t) => (
        <div key={t.tier} className={t.score == null ? 'faint' : ''}><b>{pctOf(t)}</b>{TIER_LABEL[t.tier]}<span>{t.score == null ? 'nothing expected' : site ? `average of the page tier scores · weight ${t.weight}` : `${t.correct} of ${t.expected} correct · weight ${t.weight}`}</span></div>))}
      <div className={gate ? 'tgate on' : 'tgate'}><b>{gate}</b>Blocked<span>{gate ? `${h.blocked ?? 0} blocked, ${h.needsApproval ?? 0} needing MLR approval. Not part of the score.` : 'Nothing blocked'}</span></div>
    </div>
  );
}

/** The fixed explanation with the worked example (numbers from config/rules.json). */
export function HowExplained({ site }: { site?: boolean }) {
  const w = TIER_WEIGHTS;
  const ex = weighted({ must: { expected: 6, correct: 5 }, should: { expected: 4, correct: 2 }, optional: { expected: 5, correct: 1 } });
  return (
    <div className="hnote">
      <p><b>How this score is calculated</b></p>
      <ul>
        <li>Each item the page should have is sorted into a tier from the rule categories for this site type: <b>Must-have</b> (weight {w.must}), <b>Should-have</b> (weight {w.should}) and <b>Optional</b> (weight {w.optional}). A <b>Conditional</b> item counts as Must-have once its condition is met. A <b>Restricted</b> item counts in its tier only once MLR approval is recorded.</li>
        <li><b>Tier score</b> = correct items ÷ expected items in that tier.</li>
        <li><b>Page score</b> = Σ tier score × tier weight. If a tier has nothing expected on the page, its weight is shared by the other tiers in proportion.</li>
        {site && <li><b>Website score</b> = the average of the page scores.</li>}
        <li><b>Blocked</b> is a gate shown next to the score, not part of it: a Not allowed item that is present, or a Restricted value without MLR approval, blocks the page until it is fixed.</li>
      </ul>
      <p><b>Worked example.</b> Must-have 5 of 6 correct, Should-have 2 of 4, Optional 1 of 5:<br />
        {w.must} × 5/6 + {w.should} × 2/4 + {w.optional} × 1/5 = {Math.round(w.must * 5 / 6)} + {Math.round(w.should * 2 / 4)} + {Math.round(w.optional / 5)} = <b>{ex.pct}%</b>.
        The old method counted every item the same: 8 of 15 = 53%. Must-have items now weigh more, so missing one of them costs more than missing an Optional one.</p>
    </div>
  );
}

function RowsTable({ rows }: { rows: HealthRow[] }) {
  return (
    <div className="tw"><table><thead><tr><th>Item</th><th>Category · tier</th><th>What the page shows</th><th>Current schema</th><th>Status</th></tr></thead><tbody>
      {rows.map((r) => (
        <tr key={r.key}><td className="mono small">{r.label}{r.site && <span className="tag cat" style={{ marginLeft: 6 }}>site</span>}</td>
          <td className="small">{CAT[r.category] ?? r.category}{r.tier ? ` · ${TIER_LABEL[r.tier]}` : ' · not scored'}</td>
          <td className="small">{r.value}{r.source && <div className="faint mono" style={{ fontSize: 11 }}>{r.source}</div>}</td>
          <td className="small">{r.found || <span className="faint">Not in the current schema</span>}{r.why && <div className="critical" style={{ fontSize: 12 }}>{r.why}</div>}</td>
          <td><span className={`pill ${HST[r.state]?.[0] ?? 'n'}`}>{HST[r.state]?.[1] ?? r.state}</span></td></tr>))}
    </tbody></table></div>
  );
}

export function PageHealthTable({ h }: { h: Health | null }) {
  if (!h || !h.tiers) return <><p className="muted">Not measured yet. Open the audit again to recompute this page.</p><HowExplained /></>;
  if (h.pct == null) return <><p className="muted">Not measured: no item is expected on this page.</p><HowExplained /></>;
  return (
    <>
      <TierScores h={h} />
      <p className="small muted">= {h.tiers.filter((t) => t.score != null).map((t) => `${Math.round(t.effWeight)} × ${t.correct}/${t.expected}`).join(' + ')} = {h.pct}%</p>
      <RowsTable rows={h.rows} />
      <HowExplained />
    </>
  );
}

function SiteBody({ site, pages }: { site: SiteHealth; pages: SitePage[] }) {
  const [pid, setPid] = useState<string | null>(null);
  const p = pages.find((x) => x.id === pid);
  if (p) return <><button className="lnk" onClick={() => setPid(null)}>← Back to the website score</button><h3 style={{ margin: '10px 0' }}>{p.path}</h3><PageHealthTable h={p.health} /></>;
  return (
    <>
      <TierScores h={site} site />
      <div className="tw"><table><thead><tr><th>Page</th><th /><th className="num">Must-have</th><th className="num">Should-have</th><th className="num">Optional</th><th className="num">Blocked</th><th className="num">Score</th></tr></thead><tbody>
        {pages.map((x) => {
          const t = (k: string) => { const r = x.health?.tiers?.find((y) => y.tier === k); return r ? pctOf(r) : '–'; };
          return <tr key={x.id} className="click" onClick={() => setPid(x.id)}><td className="mono small">{x.path}</td><td className="small muted">{x.pageType}</td>
            <td className="num">{t('must')}</td><td className="num">{t('should')}</td><td className="num">{t('optional')}</td>
            <td className="num">{x.health ? (x.health.blocked ?? 0) + (x.health.needsApproval ?? 0) : '–'}</td>
            <td className="num">{x.health?.pct == null ? '–' : `${x.health.pct}%`}</td></tr>;
        })}
        <tr><td><b>Website score</b> (average of {site.pages} page{site.pages === 1 ? '' : 's'})</td><td /><td /><td /><td /><td className="num"><b>{site.blocked + site.needsApproval}</b></td><td className="num"><b>{site.pct == null ? '–' : `${site.pct}%`}</b></td></tr>
      </tbody></table></div>
      <p className="small muted" style={{ marginTop: 6 }}>Select a page to see its items.</p>
      <HowExplained site />
    </>
  );
}

/** Link + modal. Give either `page` (one page) or `site` + `pages` (whole audit). */
export function HowCalculated({ page, path, site, pages, className }: { page?: Health | null; path?: string; site?: SiteHealth; pages?: SitePage[]; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`howbtn ${className ?? ''}`} onClick={() => setOpen(true)}>How this score is calculated</button>
      {open && (
        <Modal wide title={site ? 'How the website score is calculated' : `How the score for ${path ?? 'this page'} is calculated`} onClose={() => setOpen(false)}>
          {site ? <SiteBody site={site} pages={pages ?? []} /> : <PageHealthTable h={page ?? null} />}
        </Modal>)}
    </>
  );
}
export type { SiteHealth };
