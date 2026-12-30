'use client';
// "How is this calculated?" (final UI healthBreak / explainHealth): correct ÷ expected, coverage, accuracy and a
// per-property table. Site scope counts Organization/WebSite once for the domain.
import { useState } from 'react';
import type { Health, HealthRow } from '@/lib/schema/health';
import { Modal } from './Overlay';

const HST: Record<string, [string, string]> = { correct: ['ok', 'Correct'], wrong: ['critical', 'Present but wrong'], missing: ['n', 'Missing'] };
type SitePage = { id: string; path: string; pageType: string; health: Health | null };
export type SiteHealth = { pct: number | null; correct: number; expected: number; present: number; coverage?: number; accuracy?: number | null; siteRows: HealthRow[] };

function Top({ h }: { h: { pct: number | null; correct: number; expected: number; present: number } }) {
  const coverage = h.expected ? Math.round((h.present / h.expected) * 100) : null;
  const accuracy = h.present ? Math.round((h.correct / h.present) * 100) : null;
  return (
    <>
      <div className="hform"><div><b>{h.expected ? `${h.pct}%` : '–'}</b><span>Schema health</span></div><div className="eq">= <b>{h.correct}</b> correct properties ÷ <b>{h.expected}</b> expected properties</div></div>
      <div className="hparts">
        <div><b>{coverage == null ? '–' : `${coverage}%`}</b>Coverage<span>{h.present} of {h.expected} expected properties are in the schema (the rest are missing)</span></div>
        <div><b>{accuracy == null ? '–' : `${accuracy}%`}</b>Accuracy<span>{h.correct} of {h.present} marked-up properties match what the page shows</span></div>
      </div>
    </>
  );
}
function Notes({ site }: { site?: boolean }) {
  return (
    <ul className="hnote">
      <li><b>Expected</b> = properties of the schema types recommended for the page, counted only when the page actually shows that content (for example, no active ingredient on the page means it is not expected).</li>
      <li>Medical properties that need approval (dose, warnings, indication) are counted only when an approved source exists.</li>
      {site && <li>Company and website details (Organization, WebSite) are counted once for the whole website, not once per page.</li>}
      <li>Compliance problems such as unapproved claims are not part of the score. They set the page to <b>Blocked</b> until they are removed.</li>
      <li>The diagnostic score shown by the validator is a separate, weighted check of the schema; it is not schema health.</li>
    </ul>
  );
}

export function PageHealthTable({ h }: { h: Health | null }) {
  if (!h || !h.expected) return <><p className="muted">Not measured: nothing on this page provides evidence for the recommended schema types, so no property is expected.</p><Notes /></>;
  return (
    <>
      <Top h={h} />
      <div className="tw"><table><thead><tr><th>Property</th><th>What the page shows</th><th>What the schema says</th><th>Status</th></tr></thead><tbody>
        {h.rows.map((r) => (
          <tr key={r.key}><td className="mono small">{r.key}{r.site && <span className="tag cat" style={{ marginLeft: 6 }}>site</span>}</td>
            <td className="small">{r.value}<div className="faint mono" style={{ fontSize: 11 }}>{r.source}</div></td>
            <td className="small">{r.found || <span className="faint">Not in the schema</span>}{r.why && <div className="critical" style={{ fontSize: 12 }}>{r.why}</div>}</td>
            <td><span className={`pill ${HST[r.state][0]}`}>{HST[r.state][1]}</span></td></tr>))}
      </tbody></table></div>
      <Notes />
    </>
  );
}

function SiteBody({ site, pages }: { site: SiteHealth; pages: SitePage[] }) {
  const [pid, setPid] = useState<string | null>(null);
  const p = pages.find((x) => x.id === pid);
  if (p) return <><button className="lnk" onClick={() => setPid(null)}>← Back to the website score</button><h3 style={{ margin: '10px 0' }}>{p.path}</h3><PageHealthTable h={p.health} /></>;
  const sc = site.siteRows.filter((r) => r.state === 'correct').length;
  return (
    <>
      <Top h={site} />
      <div className="tw"><table><thead><tr><th>Counted for</th><th /><th className="num">Correct / expected</th><th className="num">Health</th></tr></thead><tbody>
        <tr><td><b>Company and website details</b></td><td className="small muted">Counted once</td><td className="num">{sc} / {site.siteRows.length}</td><td className="num">{site.siteRows.length ? `${Math.round((sc / site.siteRows.length) * 100)}%` : '–'}</td></tr>
        {pages.map((x) => {
          const rows = (x.health?.rows ?? []).filter((r) => !r.site), c = rows.filter((r) => r.state === 'correct').length;
          return <tr key={x.id} className="click" onClick={() => setPid(x.id)}><td className="mono small">{x.path}</td><td className="small muted">{x.pageType}</td><td className="num">{c} / {rows.length}</td><td className="num">{rows.length ? `${Math.round((c / rows.length) * 100)}%` : '–'}</td></tr>;
        })}
        <tr><td><b>Total</b></td><td /><td className="num"><b>{site.correct} / {site.expected}</b></td><td className="num"><b>{site.expected ? `${site.pct}%` : '–'}</b></td></tr>
      </tbody></table></div>
      <p className="small muted" style={{ marginTop: 6 }}>Select a page to see its properties.</p>
      <Notes site />
    </>
  );
}

/** Link + modal. Give either `page` (one page) or `site` + `pages` (whole audit). */
export function HowCalculated({ page, path, site, pages, className }: { page?: Health | null; path?: string; site?: SiteHealth; pages?: SitePage[]; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`howbtn ${className ?? ''}`} onClick={() => setOpen(true)}>How is this calculated?</button>
      {open && (
        <Modal wide title={site ? 'How the website score is calculated' : `How the score for ${path ?? 'this page'} is calculated`} onClose={() => setOpen(false)}>
          {site ? <SiteBody site={site} pages={pages ?? []} /> : <PageHealthTable h={page ?? null} />}
        </Modal>)}
    </>
  );
}
