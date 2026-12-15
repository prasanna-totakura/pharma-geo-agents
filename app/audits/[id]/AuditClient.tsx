'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Icon } from '@/components/Icon';
import { AUDIT_PILL } from '@/lib/ui/status';
import { PAGE_TYPES } from '@/lib/schema/pageTypes';
import { LAYER_LABEL, SEVERITY_LABEL, type Layer, type Severity } from '@/lib/schema/types';
import type { HealthRow } from '@/lib/schema/health';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Summary = any;
const TABS = ['Pages', 'Findings', 'GEO readiness', 'Decisions', 'URLs & log'] as const;
const STATE_LABEL: Record<string, string> = { open: 'No decision', confirmed: 'Confirmed – to fix', accepted: 'Risk accepted', mlr_pending: 'MLR pending', mlr_approved: 'MLR approved', mlr_rejected: 'MLR rejected – remove', resolved: 'Resolved' };
const STATE_PILL: Record<string, string> = { open: 'n', confirmed: 'high', accepted: 'medium', mlr_pending: 'high', mlr_approved: 'ok', mlr_rejected: 'critical', resolved: 'ok' };
const HSTATE: Record<string, string> = { correct: 'ok', wrong: 'critical', missing: 'n' };

function Meter({ v }: { v: number | null | undefined }) {
  if (v == null) return <span className="muted">–</span>;
  const c = v >= 85 ? 'var(--ok)' : v >= 60 ? 'var(--med)' : 'var(--crit)';
  return <span className="meter"><i><u style={{ width: `${v}%`, background: c }} /></i><b>{v}</b></span>;
}

export default function AuditClient({ id }: { id: string }) {
  const q = useSearchParams();
  const [s, setS] = useState<Summary | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>('Pages');
  const [running, setRunning] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [sevFilter, setSevFilter] = useState<'all' | Severity | 'pharma'>('all');
  const stop = useRef(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/audits/${id}`);
    if (r.ok) setS(await r.json()); else setErr((await r.json()).error ?? 'Could not load the audit.');
  }, [id]);

  const run = useCallback(async () => {
    if (running) return;
    stop.current = false; setRunning(true); setErr('');
    try {
      for (let i = 0; i < 200 && !stop.current; i++) {
        const r = await fetch(`/api/audits/${id}/run`, { method: 'POST' });
        const j = await r.json();
        await load();
        if (!r.ok) { setErr(j.error ?? 'Batch failed.'); break; }
        if (j.finished || ['review', 'complete', 'paused', 'failed'].includes(j.status)) break;
        if (j.busy) await new Promise((res) => setTimeout(res, 3000));
      }
    } finally { setRunning(false); }
  }, [id, load, running]);

  useEffect(() => { load(); }, [load]);
  const started = useRef(false);
  useEffect(() => {
    if (!started.current && s && q.get('start') && s.audit.status === 'queued') { started.current = true; run(); }
  }, [s, q, run]);

  async function post(url: string, body?: unknown) {
    setErr(''); setMsg('');
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error ?? 'Request failed.'); return null; }
    await load(); return j;
  }
  async function pause() { stop.current = true; await post(`/api/audits/${id}/pause`); setMsg('Paused. Completed pages are kept; Resume continues from the next URL.'); }
  async function complete() {
    const r = await fetch(`/api/audits/${id}/complete`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    if (r.status === 409) {
      const j = await r.json();
      if (j.open && confirm(`${j.error} Complete anyway and carry them forward?`)) await post(`/api/audits/${id}/complete`, { confirmOpen: true });
      else if (!j.open) setErr(j.error);
    } else await load();
  }
  async function decide(f: any, kind: string) {
    let note: string | undefined;
    if (kind === 'mlr_approve' || kind === 'mlr_reject') {
      const n = prompt(kind === 'mlr_approve' ? 'MLR approval reference (job code / note). Required for critical findings.' : 'Reason for rejection (optional)');
      if (n === null) return; note = n;
    }
    await post(`/api/findings/${f.id}/decision`, { kind, note });
  }
  async function approve(pageId: string, key: string) {
    const ref = prompt(`Record MLR approval for ${key}. Enter the approval reference (MLR job code):`);
    if (!ref) return;
    if (await post(`/api/pages/${pageId}/approve`, { key, reference: ref })) setMsg(`MLR approval recorded for ${key}.`);
  }
  async function setType(pageId: string, pageType: string) {
    const r = await fetch(`/api/pages/${pageId}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pageType }) });
    if (!r.ok) setErr((await r.json()).error); else await load();
  }

  if (err && !s) return <div className="wrap"><div className="errbox">{err}</div></div>;
  if (!s) return <div className="wrap"><p className="muted">Loading…</p></div>;
  const a = s.audit, m = s.metrics;
  const done = s.urls.filter((u: any) => u.state === 'done').length, pending = s.urls.filter((u: any) => u.state === 'pending').length;
  const excluded = s.urls.length - done - pending;
  const status = running ? 'running' : a.displayStatus;
  const editable = a.status !== 'complete';
  const findings = s.findings.filter((f: any) => f.severity !== 'info' || f.layer === 'pharma')
    .filter((f: any) => sevFilter === 'all' || (sevFilter === 'pharma' ? f.layer === 'pharma' : f.severity === sevFilter));
  const pageOf = (pid: string) => s.pages.find((p: any) => p.id === pid);
  const activeDecision = (fid: string) => [...s.decisions].reverse().find((d: any) => d.findingId === fid && !d.undone);

  return (
    <div className="wrap">
      <div className="ph">
        <div className="crumb"><Link href="/audits">Projects</Link> /</div>
        <h1>{a.name}</h1>
        <p className="muted">{a.startUrl} · {a.mode === 'single' ? 'single page' : a.mode === 'list' ? 'URL list' : `domain, up to ${a.pageLimit} pages`}</p>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="sech" style={{ margin: 0 }}>
          <span className={`pill ${AUDIT_PILL[status] ?? 'n'}`} data-testid="audit-status">{running ? 'In progress' : a.statusLabel}</span>
          <span className="small muted">{done} analysed · {pending} pending · {excluded} excluded</span>
          <div className="r">
            {running && <button className="btn sm" onClick={pause}><Icon name="x" />Pause</button>}
            {!running && ['queued', 'paused', 'running'].includes(a.displayStatus) && <button className="btn sm pri" onClick={run}><Icon name="scan" />{a.status === 'queued' ? 'Start' : 'Resume'}</button>}
            {!running && a.status === 'review' && <button className="btn sm pri" onClick={complete}>Complete review</button>}
            {a.status === 'complete' && <span className="small muted">Completed {new Date(a.completedAt).toLocaleString()}. Decisions are locked.</span>}
            {s.pages.length > 0 && !running && <>
              <Link className="btn sm" href={`/audits/${id}/report`}><Icon name="file" />Report</Link>
              <a className="btn sm" href={`/api/audits/${id}/export?format=xlsx`} data-testid="export-xlsx"><Icon name="dl" />Excel</a>
              <a className="btn sm" href={`/api/audits/${id}/export?format=csv`}><Icon name="dl" />CSV</a>
              <a className="btn sm" href={`/api/audits/${id}/export?format=jsonld`} data-testid="export-jsonld"><Icon name="dl" />JSON-LD</a>
            </>}
          </div>
        </div>
        {(running || pending > 0) && s.urls.length > 0 && <div className="meter" style={{ marginTop: 10 }}><i><u style={{ width: `${Math.round(((done + excluded) / s.urls.length) * 100)}%`, background: 'var(--brand)' }} /></i><b>{Math.round(((done + excluded) / s.urls.length) * 100)}%</b></div>}
        {msg && <div className="note">{msg}</div>}
        {err && <div className="errbox" role="alert">{err}</div>}
      </div>

      <div className="kpis">
        <div className="kpi hero"><span className="kl">Schema health</span><b data-testid="kpi-health">{m.health}%</b><span className="ksub">{m.healthCorrect} correct ÷ {m.healthExpected} expected properties</span></div>
        <div className="kpi"><span className="kl">Key-type coverage</span><b>{m.keyTypeCoverage}%</b><span className="ksub">Recommended primary types present</span></div>
        <div className={`kpi ${m.bySeverity.critical ? 'bad' : ''}`}><span className="kl">Critical findings</span><b>{m.bySeverity.critical}</b><span className="ksub">{m.bySeverity.high} high · {m.bySeverity.medium} medium · {m.bySeverity.low} low</span></div>
        <div className={`kpi ${m.blocked ? 'bad' : ''}`}><span className="kl">Blocked pages</span><b data-testid="kpi-blocked">{m.blocked}</b><span className="ksub">Open critical pharma finding</span></div>
        <div className="kpi"><span className="kl">GEO readiness</span><b>{m.geo}%</b><span className="ksub">{s.geo.filter((g: any) => g.state === 'pass').length} of {s.geo.length} checks pass</span></div>
      </div>
      <p className="small muted" style={{ marginTop: -8 }}>Schema health = correct ÷ expected properties (audit). Diagnostic score per page = weighted validator buckets. Google eligibility is reported separately in the validator and is not scored. MLR queue: {m.mlrQueue}. Human review required; nothing is published automatically.</p>

      <div className="seg" role="tablist" style={{ margin: '14px 0' }}>
        {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}{t === 'Findings' ? ` (${s.findings.filter((f: any) => f.severity !== 'info').length})` : ''}</button>)}
      </div>

      {tab === 'Pages' && (
        <div className="card tw">
          {!s.pages.length ? <div className="empty">{running ? 'Retrieving pages…' : 'No pages analysed yet.'}</div> : (
            <table data-testid="pages-table">
              <thead><tr><th>Page</th><th>Page type</th><th>Status</th><th>Schema health</th><th className="num">Diagnostic score</th><th>Missing types</th><th /></tr></thead>
              <tbody>{s.pages.map((p: any) => (
                <PageRows key={p.id} p={p} open={open === p.id} toggle={() => setOpen(open === p.id ? null : p.id)} editable={editable} setType={setType} approve={approve} />
              ))}</tbody>
            </table>)}
        </div>)}

      {tab === 'Findings' && (
        <div className="card">
          <div className="seg" style={{ marginBottom: 12 }}>
            {(['all', 'pharma', 'critical', 'high', 'medium', 'low'] as const).map((k) => <button key={k} className={sevFilter === k ? 'on' : ''} onClick={() => setSevFilter(k)}>{k === 'all' ? 'All' : k === 'pharma' ? 'Pharma / MLR' : SEVERITY_LABEL[k]}</button>)}
          </div>
          {!findings.length ? <p className="muted">No findings.</p> : (
            <div className="flist">{findings.map((f: any) => {
              const pg = pageOf(f.pageId); const d = activeDecision(f.id);
              return (
                <div className="finding" key={f.id} data-rule={f.rule}>
                  <span className={`pill ${f.severity}`}>{SEVERITY_LABEL[f.severity as Severity]}</span>
                  <div className="g">
                    <b>{f.message}</b>
                    <div>{LAYER_LABEL[f.layer as Layer]} · <span className="path">{pg?.path}{f.path ? ` · ${f.path}` : ''}</span></div>
                    {f.why && <div>{f.why}</div>}
                    <div style={{ marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span className={`pill ${STATE_PILL[f.state] ?? 'n'}`}>{STATE_LABEL[f.state] ?? f.state}</span>
                      {editable && (f.layer === 'pharma'
                        ? <><button className="btn sm" onClick={() => decide(f, 'mlr_approve')}>MLR approve</button><button className="btn sm" onClick={() => decide(f, 'mlr_reject')}>MLR reject</button></>
                        : <><button className="btn sm" onClick={() => decide(f, 'confirm')}>Confirm (fix)</button><button className="btn sm" onClick={() => decide(f, 'accept')}>Accept risk</button></>)}
                      {editable && d && <button className="lnk" onClick={() => post(`/api/decisions/${d.id}/undo`)}>Undo</button>}
                      {pg && <Link className="lnk" href={`/validator?page=${pg.id}`}>Open in validator</Link>}
                    </div>
                  </div>
                </div>);
            })}</div>)}
          <p className="small muted" style={{ marginTop: 12 }}>A decision is a review record. Findings resolve when a re-crawl no longer shows them. Pharma findings need an MLR decision.</p>
        </div>)}

      {tab === 'GEO readiness' && (
        <div className="card tw"><table>
          <thead><tr><th>Check</th><th>Result</th><th>Detail</th></tr></thead>
          <tbody>{s.geo.map((g: any) => (
            <tr key={g.key}><td><b>{g.key}</b><div className="small muted">{g.desc}</div></td>
              <td><span className={`pill ${g.state === 'pass' ? 'ok' : g.state === 'warn' ? 'medium' : 'critical'}`}>{g.state === 'pass' ? 'Pass' : g.state === 'warn' ? 'Check' : 'Fail'}</span></td>
              <td className="small">{g.detail}</td></tr>))}</tbody>
        </table><p className="small muted">GEO readiness is a technical checklist computed from the retrieved HTML. It does not predict AI citations or rankings.</p></div>)}

      {tab === 'Decisions' && (
        <div className="card tw">{!s.decisions.length ? <p className="muted">No decisions yet.</p> : <table>
          <thead><tr><th>When</th><th>Decision</th><th>Detail</th><th /></tr></thead>
          <tbody>{[...s.decisions].reverse().map((d: any) => {
            const f = s.findings.find((x: any) => x.id === d.findingId);
            return (<tr key={d.id} style={d.undone ? { opacity: .5 } : undefined}>
              <td className="small">{new Date(d.createdAt).toLocaleString()}</td>
              <td><b>{d.kind.replace('_', ' ')}</b>{d.undone && <span className="pill n" style={{ marginLeft: 6 }}>Undone</span>}</td>
              <td className="small">{f ? `${f.rule} · ${pageOf(f.pageId)?.path ?? ''}` : d.payload.key ? `${d.payload.key} (${d.payload.reference})` : d.kind === 'confirm_type' ? `${d.payload.from?.pageType} → ${d.payload.to?.pageType ?? d.payload.from?.pageType}` : ''}{d.payload.note ? ` · “${d.payload.note}”` : ''}</td>
              <td>{editable && !d.undone && <button className="lnk" onClick={() => post(`/api/decisions/${d.id}/undo`)}>Undo</button>}</td></tr>);
          })}</tbody></table>}</div>)}

      {tab === 'URLs & log' && (
        <div className="cols">
          <div className="card tw"><h2>URLs</h2><table>
            <thead><tr><th>URL</th><th>State</th></tr></thead>
            <tbody>{s.urls.map((u: any) => <tr key={u.id}><td className="small">{u.url}</td><td><span className={`pill ${u.state === 'done' ? 'ok' : u.state === 'pending' ? 'n' : 'medium'}`}>{u.state}</span>{u.reason && <div className="small muted">{u.reason}</div>}</td></tr>)}</tbody>
          </table></div>
          <div className="card"><h2>Activity</h2>
            {a.robotsNote && <p className="small">robots.txt: {a.robotsNote}</p>}
            <ul className="small" style={{ paddingLeft: 18 }}>{[...s.events].reverse().map((e: any) => <li key={e.id} className={e.level === 'error' ? 'critical' : ''}>{new Date(e.createdAt).toLocaleTimeString()} · {e.message}</li>)}</ul>
          </div>
        </div>)}
    </div>
  );
}

function PageRows({ p, open, toggle, editable, setType, approve }: { p: any; open: boolean; toggle: () => void; editable: boolean; setType: (id: string, t: string) => void; approve: (id: string, key: string) => void }) {
  const rows: HealthRow[] = p.health?.rows ?? [];
  return (
    <>
      <tr className="click" onClick={toggle} data-path={p.path}>
        <td><b>{p.path}</b><div className="small muted">{p.title}</div></td>
        <td onClick={(e) => e.stopPropagation()}>
          {editable ? <select value={p.pageType} onChange={(e) => setType(p.id, e.target.value)} aria-label="Page type">{PAGE_TYPES.map((t) => <option key={t}>{t}</option>)}</select> : p.pageType}
          <div className="small muted">{p.typeConfirmed ? 'Confirmed' : 'Suggested'} · {p.audience}</div>
        </td>
        <td><span className={`pill ${p.statusClass}`}>{p.status}</span></td>
        <td><Meter v={p.health ? p.health.pct : null} /></td>
        <td className="num">{p.score ?? '–'}</td>
        <td>{p.missing.length ? p.missing.map((t: string) => <span key={t} className="t miss">{t}</span>) : <span className="muted small">None</span>}</td>
        <td onClick={(e) => e.stopPropagation()} style={{ whiteSpace: 'nowrap' }}>
          <Link className="btn sm" href={`/generator?page=${p.id}`}><Icon name="code" />Generate</Link>{' '}
          <Link className="btn sm ghost" href={`/validator?page=${p.id}`}>Validate</Link>
        </td>
      </tr>
      {open && (
        <tr><td colSpan={7} style={{ background: 'var(--panel)' }}>
          <div className="small" style={{ marginBottom: 8 }}><b>Schema health</b>: {p.health?.correct ?? 0} correct ÷ {p.health?.expected ?? 0} expected ({p.health?.wrong ?? 0} wrong, {p.health?.missing ?? 0} missing). Present types: {p.present.length ? p.present.join(', ') : 'none'}.</div>
          {!rows.length ? <p className="small muted">No expected properties: nothing on this page provides evidence for the recommended types.</p> : (
            <table className="small"><thead><tr><th>Property</th><th>Expected (evidence)</th><th>Found in markup</th><th>State</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.key + r.prop}><td className="mono">{r.type}.{r.prop}{r.site && <span className="tag cat" style={{ marginLeft: 6 }}>site</span>}</td>
                  <td>{r.value}<div className="muted">{r.source}</div></td><td>{r.found || <span className="muted">—</span>}</td>
                  <td><span className={`pill ${HSTATE[r.state]}`}>{r.state}</span>{r.why && <div className="muted">{r.why}</div>}</td></tr>))}</tbody></table>)}
          <GatedEvidence p={p} editable={editable} approve={approve} />
        </td></tr>)}
    </>
  );
}

function GatedEvidence({ p, editable, approve }: { p: any; editable: boolean; approve: (id: string, key: string) => void }) {
  const gated = (p.gated ?? []) as { key: string; value: string; source: string; note?: string; section?: string }[];
  if (!gated.length) return null;
  return (
    <div className="warnbox" style={{ marginTop: 10 }}>
      <b>Approval-gated values found on the page</b> (left out of generated markup until MLR approval):
      <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{gated.map((g) => (
        <li key={g.key}><span className="mono">{g.key}</span>: “{g.value.slice(0, 140)}{g.value.length > 140 ? '…' : ''}” {g.section && <span className="small muted">(source section: <b>{g.section}</b>) </span>}<span className="pill n">{g.source === 'approved' ? 'MLR approved' : 'Approval required'}</span>
          {editable && g.source !== 'approved' && <button className="lnk" onClick={() => approve(p.id, g.key)}>Record MLR approval</button>}</li>))}</ul>
    </div>
  );
}
