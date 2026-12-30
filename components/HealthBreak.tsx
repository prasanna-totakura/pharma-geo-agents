'use client';
// "How this score is calculated" (Part C): weighted tiers from the rule categories, Blocked shown separately.
import { useState } from 'react';
import { TIER_LABEL, type Health, type HealthRow, type SiteHealth, type TierScore } from '@/lib/schema/health';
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

const r1 = (n: number) => (Math.round(n * 10) / 10).toString();

/** The real calculation for one page: tier scores, weights (shared out when a tier is empty), result. */
function PageSteps({ h }: { h: Health }) {
  const tiers = h.tiers ?? [];
  const used = tiers.filter((t) => t.score != null), empty = tiers.filter((t) => t.score == null);
  const w = TIER_WEIGHTS;
  return (
    <ol className="steps-calc">
      <li><b>Tier scores</b> (correct ÷ expected):
        <ul>{tiers.map((t) => <li key={t.tier}>{TIER_LABEL[t.tier]}: {t.score == null ? 'nothing expected on this page' : <>{t.correct} ÷ {t.expected} = <b>{pctOf(t)}</b></>}</li>)}</ul></li>
      <li><b>Weights</b>: Must-have {w.must}, Should-have {w.should}, Optional {w.optional}.
        {empty.length > 0 && used.length > 0 && <> {empty.map((t) => TIER_LABEL[t.tier]).join(' and ')} {empty.length === 1 ? 'has' : 'have'} nothing expected, so {empty.length === 1 ? 'its' : 'their'} weight is shared by the other tiers: {used.map((t) => `${TIER_LABEL[t.tier]} ${r1(t.effWeight)}`).join(', ')}.</>}</li>
      <li><b>Page score</b> = {used.map((t) => `${r1(t.effWeight)} × ${t.correct}/${t.expected}`).join(' + ')} = {used.map((t) => r1(t.effWeight * (t.score ?? 0))).join(' + ')} = <b>{h.pct}%</b></li>
      <li><b>Blocked</b>: {(h.blocked ?? 0) + (h.needsApproval ?? 0)} item(s) ({h.blocked ?? 0} blocked, {h.needsApproval ?? 0} needing MLR approval). Shown next to the score, not part of it.</li>
    </ol>
  );
}

/** The real calculation for the website: each page score, then the average. */
function SiteSteps({ site, pages }: { site: SiteHealth; pages: SitePage[] }) {
  const scored = pages.filter((p) => p.health?.pct != null);
  const sum = scored.reduce((a, p) => a + (p.health!.pct as number), 0);
  return (
    <ol className="steps-calc">
      <li><b>Each page gets its own score</b> (select a page above to see its calculation): {scored.map((p) => `${p.path} ${p.health!.pct}%`).join(' · ')}.</li>
      <li><b>Website score</b> = average of the page scores = ({scored.map((p) => p.health!.pct).join(' + ')}) ÷ {scored.length} = {sum} ÷ {scored.length} = <b>{site.pct}%</b></li>
      <li><b>Tier cards</b> are averaged the same way: {(site.tiers ?? []).map((t) => `${TIER_LABEL[t.tier]} ${pctOf(t)}`).join(', ')}.</li>
      <li><b>Blocked</b>: {site.blocked + site.needsApproval} item(s) across the pages ({site.blocked} blocked, {site.needsApproval} needing MLR approval). Not part of the score.</li>
    </ol>
  );
}

/** Short rules under the real calculation (numbers from config/rules.json). */
export function HowExplained({ site }: { site?: boolean }) {
  const w = TIER_WEIGHTS;
  return (
    <details className="hnote"><summary><b>The rules behind the score</b></summary>
      <ul>
        <li>Each item the page should have is put in a tier from the rule categories for this site type: <b>Must-have</b> (weight {w.must}), <b>Should-have</b> ({w.should}) or <b>Optional</b> ({w.optional}). A <b>Conditional</b> item counts as Must-have once its condition is met. A <b>Restricted</b> item counts only once MLR approval is recorded.</li>
        <li>If a tier has nothing expected on a page, its weight is shared by the other tiers.</li>
        {site && <li>The website score is the average of the page scores.</li>}
        <li><b>Blocked</b> is a gate, not a penalty: a Not allowed item, or a Restricted value without MLR approval, stops the page from being exported until it is fixed.</li>
      </ul>
    </details>
  );
}

/** Long page text (for example safety information) is cut to a few lines, with "Show all". */
function Clamp({ text }: { text: string }) {
  const [all, setAll] = useState(false);
  if (text.length <= 120) return <>{text}</>;
  return <>{all ? text : `${text.slice(0, 110).trimEnd()}…`} <button type="button" className="lnk small" onClick={() => setAll(!all)}>{all ? 'Show less' : 'Show all'}</button></>;
}

function RowsTable({ rows }: { rows: HealthRow[] }) {
  return (
    <div className="tw"><table className="htbl"><colgroup><col style={{ width: '22%' }} /><col style={{ width: '13%' }} /><col style={{ width: '25%' }} /><col style={{ width: '22%' }} /><col style={{ width: '18%' }} /></colgroup><thead><tr><th>Item</th><th>Category</th><th>What the page shows</th><th>Current schema</th><th>Status</th></tr></thead><tbody>
      {rows.map((r) => (
        <tr key={r.key}><td className="itemc">{r.label.includes('.') ? <><span className="it-type">{r.label.slice(0, r.label.indexOf('.'))}</span><span className="it-prop">{r.label.slice(r.label.indexOf('.') + 1)}</span></> : <span className="it-prop">{r.label}</span>}{r.site && <span className="tag cat" style={{ marginLeft: 6 }}>site</span>}</td>
          <td className="catc"><span className={`pill cat-${r.category}`}>{CAT[r.category] ?? r.category}</span>{r.tier && TIER_LABEL[r.tier] !== CAT[r.category] && <div className="faint small">counts as {TIER_LABEL[r.tier]}</div>}{!r.tier && <div className="faint small">not scored</div>}</td>
          <td className="small"><Clamp text={String(r.value ?? '')} />{r.source && r.source.length <= 30 && !r.source.includes('>') && <div className="faint mono" style={{ fontSize: 11 }}>{r.source}</div>}</td>
          <td className="small">{r.found ? <Clamp text={String(r.found)} /> : <span className="faint">Not in the current schema</span>}{r.why && <div className="critical" style={{ fontSize: 12 }}>{r.why}</div>}</td>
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
      <h4 className="calc-h">How {h.pct}% is calculated for this page</h4>
      <PageSteps h={h} />
      <HowExplained />
      <h4 className="calc-h">Items checked on this page</h4>
      <RowsTable rows={h.rows} />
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
      <p className="small muted" style={{ marginTop: 6 }}>Select a page to see its calculation and items.</p>
      <h4 className="calc-h">How {site.pct ?? '–'}% is calculated</h4>
      <SiteSteps site={site} pages={pages} />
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
