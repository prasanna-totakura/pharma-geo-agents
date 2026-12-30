'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { AuditRow } from '@/lib/audit/list';
import { AUDIT_PILL as STATUS_PILL } from '@/lib/ui/status';

const FILTERS: [string, string, (a: AuditRow) => boolean][] = [
  ['all', 'All', () => true],
  ['open', 'In progress', (a) => a.status === 'running' || a.status === 'paused'],
  ['review', 'Review pending', (a) => a.status === 'review'],
  ['draft', 'Drafts', (a) => a.status === 'queued'],
  ['done', 'Completed', (a) => a.status === 'complete'],
  ['failed', 'Failed', (a) => a.status === 'failed'],
];
const scope = (a: AuditRow) => (a.mode === 'single' ? 'Single Page' : a.mode === 'list' ? 'URL List' : `${a.mode === 'sitemap' ? 'Sitemap' : 'Full Domain'} · up to ${a.pageLimit} pages`);
const fmt = (s: string) => new Date(s).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
type M = { health: number | null; bySeverity: { critical: number; high: number }; keyTypeCoverage: number | null; opportunities: number; pages: number };

export default function Audits() {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  const [compare, setCompare] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [cmp, setCmp] = useState<Record<string, M>>({});
  useEffect(() => { fetch('/api/audits').then((r) => r.json()).then((j) => setRows(j.audits ?? [])); }, []);
  useEffect(() => { for (const id of sel) if (!cmp[id]) fetch(`/api/audits/${id}`).then((r) => r.json()).then((j) => setCmp((c) => ({ ...c, [id]: j.metrics }))); }, [sel, cmp]);

  const pred = FILTERS.find((x) => x[0] === f)![2];
  const qq = q.trim().toLowerCase();
  const list = (rows ?? []).filter(pred).filter((a) => !qq || `${a.name} ${a.id} ${a.market} ${a.domains.join(' ')} ${a.statusLabel}`.toLowerCase().includes(qq))
    .sort((x, y) => Number(x.status === 'complete') - Number(y.status === 'complete') || y.updatedAt.localeCompare(x.updatedAt));
  const pair = sel.map((id) => rows?.find((r) => r.id === id)).filter(Boolean).sort((x, y) => x!.updatedAt.localeCompare(y!.updatedAt)) as AuditRow[];

  return (
    <div className="wrap hub">
      <div className="hub-head"><div><h1>Projects</h1><p className="muted">Every audit is stored here: drafts, audits in progress, reviews and completed reports.</p></div>
        <div className="hub-acts"><Link className="btn pri" href="/audits/new">+ New audit</Link></div></div>
      <section className="card">
        <div className="hub-row">
          <div className="seg" role="group" aria-label="Filter by status">{FILTERS.map(([k, l, p]) => <button key={k} type="button" className={f === k ? 'on' : ''} aria-pressed={f === k} onClick={() => setF(k)}>{l} <span className="cnt">{(rows ?? []).filter(p).length}</span></button>)}</div>
          <button type="button" className="btn sm ghost" aria-pressed={compare} onClick={() => { setCompare(!compare); setSel([]); setF(compare ? 'all' : 'done'); }}>{compare ? 'Exit comparison' : 'Compare two reports'}</button>
        </div>
        <div className="hub-tools"><input type="search" className="i" placeholder="Search by name, ID, domain or market" aria-label="Search projects" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {!rows ? <p className="muted">Loading…</p> : !list.length ? <p className="empty">{rows.length ? 'No projects match these filters.' : <>No audits yet. <Link href="/audits/new">Start one</Link>.</>}</p> : (
          <ul className="plist">{list.map((a) => (
            <li key={a.id} className={`prow${compare ? ' cmpmode' : ''}`}>
              {compare && <input type="checkbox" aria-label={`Compare ${a.name}`} disabled={a.status !== 'complete'} checked={sel.includes(a.id)} onChange={(e) => setSel(e.target.checked ? [...sel, a.id].slice(-2) : sel.filter((x) => x !== a.id))} />}
              <div className="pname"><b><Link href={`/audits/${a.id}`}>{a.name}</Link></b><small>{a.id.slice(0, 8)} · {a.market}</small></div>
              <div className="pdom"><span className="mono">{a.host}</span><small>{scope(a)}</small></div>
              <div className="pst2"><span className={`pill ${STATUS_PILL[a.status] ?? 'n'}`}>{a.statusLabel}</span>
                <small>{a.status === 'complete' || a.status === 'review' ? <>Health <b>{a.health == null ? '–' : `${a.health}%`}</b>{a.health === 0 && a.markupPages === 0 ? ' (no structured data found)' : ''} · {a.undecided ? `${a.undecided} open finding${a.undecided === 1 ? '' : 's'}: ${a.critical} critical, ${a.high} high` : 'no open findings'}{a.mlr ? ` · ${a.mlr} MLR` : ''}</> : a.status === 'failed' ? (a.failReason ? `Not reachable: ${a.failReason}` : 'No pages analysed') : `${a.pages} page(s) analysed`}</small></div>
              <div className="pupd"><small>Updated {fmt(a.updatedAt)}</small></div>
              <Link className="btn sm" href={`/audits/${a.id}`}>{a.status === 'review' ? 'Review' : a.status === 'queued' ? 'Continue setup' : a.status === 'paused' ? 'Resume' : 'Open'}</Link>
            </li>))}</ul>)}
        {compare && (pair.length < 2 ? <p className="small muted" style={{ marginTop: 12 }}>{pair.length ? 'Select one more completed report.' : 'Select two completed reports to compare them.'}</p> : (
          <div className="cmp fade-in">
            <div className="sech"><h3>Report comparison</h3><span className="r small muted">{pair[0].name} → {pair[1].name}</span></div>
            {cmp[pair[0].id] && cmp[pair[1].id] ? (() => {
              const a = cmp[pair[0].id], b = cmp[pair[1].id];
              const R: [string, number | null, number | null, number][] = [
                ['Schema health (%)', a.health, b.health, 1], ['Critical issues', a.bySeverity.critical, b.bySeverity.critical, -1], ['High issues', a.bySeverity.high, b.bySeverity.high, -1],
                ['Coverage of key schema types (%)', a.keyTypeCoverage, b.keyTypeCoverage, 1], ['Schema opportunities', a.opportunities, b.opportunities, -1], ['Pages validated', a.pages, b.pages, 0]];
              return (<div className="cmpgrid"><span className="ch">Metric</span><span className="ch num">{fmt(pair[0].updatedAt)}</span><span className="ch num">{fmt(pair[1].updatedAt)}</span><span className="ch num">Change</span>
                {R.map(([l, x, y, dir]) => { const d = x == null || y == null ? null : y - x; return [<span key={l}>{l}</span>, <span key={l + 1} className="num">{x ?? '–'}</span>, <span key={l + 2} className="num"><b>{y ?? '–'}</b></span>,
                  <span key={l + 3} className={`num ${d && dir && d * dir > 0 ? 'ok' : d && dir && d * dir < 0 ? 'critical' : ''}`}>{d == null ? '–' : `${d > 0 ? '+' : ''}${d}`}</span>]; })}</div>);
            })() : <p className="small muted">Loading…</p>}
            {(pair[0].host !== pair[1].host || pair[0].mode !== pair[1].mode) && <p className="small muted" style={{ marginTop: 8 }}>These reports differ in domain or scope, so changes are indicative only.</p>}
          </div>))}
      </section>
    </div>
  );
}
