'use client';
// Audit workspace (final UI `work()`): header actions, 4-step stepper, run card, KPIs, Pages / Findings review /
// GEO readiness / Decisions, page drawer (Issues · Schema health · Markup · Evidence), setup and activity log.
import { OWNER_LABEL, ownerOf } from '@/lib/schema/severity';
import { recommendation } from '@/lib/schema/messages';
import RULES from '@/config/rules.json';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Icon } from '@/components/Icon';
import { Drawer, JsonBlock, Modal } from '@/components/Overlay';
import { HowCalculated, PageHealthTable } from '@/components/HealthBreak';
import { TIER_LABEL } from '@/lib/schema/health';
import { AUDIT_PILL } from '@/lib/ui/status';
import { DeltaList } from '@/components/Delta';
import { markupDelta } from '@/lib/schema/delta';
import { PAGE_TYPES } from '@/lib/schema/pageTypes';
import { LAYER_LABEL, SEVERITY_LABEL, type Layer, type Severity } from '@/lib/schema/types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Summary = any;
const TABS = ['Pages', 'Findings review', 'GEO readiness', 'Decisions'] as const;
const STEPS: [string, string][] = [['Setup', 'Domain, scope and brand'], ['Page retrieval', 'Retrieve in-scope URLs'], ['Schema validation', 'Check the schema against rules'], ['Findings review', 'Technical and MLR decisions']];
const STATE_LABEL: Record<string, string> = { open: 'No decision', confirmed: 'Confirmed – to fix', accepted: 'Risk accepted', mlr_pending: 'MLR pending', mlr_approved: 'MLR approved', mlr_rejected: 'MLR rejected – remove', resolved: 'Resolved' };
const STATE_PILL: Record<string, string> = { open: 'n', confirmed: 'high', accepted: 'medium', mlr_pending: 'high', mlr_approved: 'ok', mlr_rejected: 'critical', resolved: 'ok' };
const TSTATE: Record<string, string> = { 'Missing · recommended': 'new', 'Missing · needs MLR approval': 'rec', 'Present · needs correction': 'fix', 'Present · valid': 'ex', 'Present · not recommended': 'no' };
const MODE: Record<string, string> = { domain: 'Full Domain', single: 'Single Page', list: 'URL List', sitemap: 'Sitemap' };
const SITE_TYPE: Record<string, string> = Object.fromEntries(Object.entries(RULES.siteTypes).map(([k, v]) => [k, v.label]));
const CATEGORY: Record<string, string> = Object.fromEntries(Object.entries(RULES.categories).map(([k, v]) => [k, v.label]));
/** Site type in use: the analyst's choice, else the detected one. */
const siteTypeOf = (p: any) => (p?.siteType && SITE_TYPE[p.siteType] ? { key: p.siteType, how: 'chosen at setup' } : p?.siteTypeDetected && SITE_TYPE[p.siteTypeDetected] ? { key: p.siteTypeDetected, how: 'detected' } : null);

/** Recommended fix shown on every finding (final UI findingRow). */
const recommendedFix = (f: any) => recommendation(f);
const needsMLR = (f: any) => f.layer === 'pharma';

function Meter({ v }: { v: number | null | undefined }) {
  if (v == null) return <span className="muted small">–</span>;
  const c = v >= 85 ? 'var(--ok)' : v >= 60 ? 'var(--med)' : 'var(--crit)';
  return <span className="meter"><i><u style={{ width: `${v}%`, background: c }} /></i><b>{v}</b></span>;
}

export default function AuditClient({ id }: { id: string }) {
  const q = useSearchParams();
  const router = useRouter();
  const [s, setS] = useState<Summary | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>('Pages');
  const [running, setRunning] = useState(false);
  const [drawer, setDrawer] = useState<{ pid: string; tab: string } | null>(null);
  const [confirm, setConfirm] = useState<null | { title: string; body: string; label: string; fn: () => void }>(null);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [sevFilter, setSevFilter] = useState<'all' | Severity>('all');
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

  async function post(url: string, body?: unknown, method = 'POST') {
    setErr(''); setMsg('');
    const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error ?? 'Request failed.'); return null; }
    await load(); return j;
  }
  async function pause() { stop.current = true; await post(`/api/audits/${id}/pause`); setMsg('Paused. Completed pages are kept; Resume continues from the next URL.'); }
  async function complete() {
    const r = await fetch(`/api/audits/${id}/complete`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    if (r.status === 409) {
      const j = await r.json();
      if (j.open) setConfirm({ title: 'Complete the audit with open findings?', body: `${j.open} finding${j.open > 1 ? 's do' : ' does'} not have a decision yet, including ${s.metrics.mlrQueue} that need MLR approval. They will be recorded as "No decision" in the report.`, label: 'Complete audit', fn: async () => { setConfirm(null); if (await post(`/api/audits/${id}/complete`, { confirmOpen: true })) setMsg('Audit completed. The report is stored in Projects and shown on the Dashboard.'); } });
      else setErr(j.error);
    } else { await load(); setMsg('Audit completed. The report is stored in Projects and shown on the Dashboard.'); }
  }
  async function rerun() {
    const a = s.audit;
    const r = await fetch('/api/audits', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: `${a.name.replace(/ \(re-run.*\)$/, '')} (re-run)`, mode: a.mode, startUrl: a.startUrl, pageLimit: a.pageLimit, urls: a.mode === 'list' ? s.urls.map((u: any) => u.url) : undefined, profile: a.profile }) });
    const j = await r.json();
    if (!r.ok) { setErr(j.error ?? 'Could not create the re-run.'); return; }
    router.push(`/audits/${j.id}?start=1`);
  }
  async function del() {
    const r = await fetch(`/api/audits/${id}`, { method: 'DELETE' });
    if (r.ok) router.push('/audits'); else setErr((await r.json()).error ?? 'Could not delete.');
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
    if (await post(`/api/pages/${pageId}`, { pageType }, 'PATCH')) setMsg('Page type updated; findings and schema health recomputed.');
  }

  if (err && !s) return <div className="wrap"><div className="errbox">{err}</div></div>;
  if (!s) return <div className="wrap"><p className="muted">Loading…</p></div>;
  const a = s.audit, m = s.metrics;
  const done = s.urls.filter((u: any) => u.state === 'done').length, pending = s.urls.filter((u: any) => u.state === 'pending').length;
  const excluded = s.urls.length - done - pending;
  const status = running ? 'running' : a.displayStatus;
  const failed = status === 'failed';
  const editable = a.status !== 'complete';
  const validated = s.pages.length > 0 && ['review', 'complete'].includes(a.status);
  const allF = s.findings.filter((f: any) => f.severity !== 'note' || f.layer === 'pharma');
  const findings = allF.filter((f: any) => sevFilter === 'all' || f.severity === sevFilter);
  const pageOf = (pid: string) => s.pages.find((p: any) => p.id === pid);
  const activeDecision = (fid: string) => [...s.decisions].reverse().find((d: any) => d.findingId === fid && !d.undone);
  const step = a.status === 'queued' ? 0 : ['running', 'paused'].includes(status) ? 1 : 3;
  const stepSub = [a.status === 'queued' ? 'Ready to start' : `Done · ${new Date(a.createdAt).toLocaleDateString()}`,
    s.urls.length ? `${done + excluded} of ${s.urls.length} URLs` : 'Not started',
    validated ? `${s.pages.length} of ${s.pages.length} pages` : failed ? 'No pages to validate' : 'Not started',
    validated ? `${m.decided} of ${m.decidable} decisions` : 'Not started'];
  const pct = s.urls.length ? Math.round(((done + excluded) / s.urls.length) * 100) : 0;
  // Part E routing: Restricted values → MLR; other Blocked → Not exportable; the rest → SEO (technical fix).
  const ownerF = (f: any) => ownerOf({ severity: f.severity, category: f.category, state: f.state });
  const mlrF = findings.filter((f: any) => ownerF(f) === 'mlr');
  const neF = findings.filter((f: any) => !mlrF.includes(f) && ownerF(f) === 'not_exportable');
  const techF = findings.filter((f: any) => !mlrF.includes(f) && !neF.includes(f));

  const FindingRow = ({ f }: { f: any }) => {
    const pg = pageOf(f.pageId); const d = activeDecision(f.id);
    const ty = f.rule.startsWith('rule-') ? String(f.path).split('.')[0] : pg?.types?.[0]?.type ?? '';
    return (
      <div className="fix" data-rule={f.rule}>
        <div><span className={`pill ${f.severity}`}>{SEVERITY_LABEL[f.severity as Severity]}</span></div>
        <div>
          <div className="muted">Page <a href="#" className="mono" onClick={(e) => { e.preventDefault(); if (pg) setDrawer({ pid: pg.id, tab: 'issues' }); }}>{pg?.path}</a> · {LAYER_LABEL[f.layer as Layer]} check{f.path ? <> · <span className="path">{f.path}</span></> : null}</div>
          <div className="small"><strong>Current status:</strong> {f.message}</div>
          {f.why && <div className="small muted">{f.why}</div>}
          {f.reason && <div className="small muted">{f.category && <span className="tag cat">{CATEGORY[f.category] ?? f.category}</span>} {f.reason}</div>}
          <div className="small rfw"><strong>Recommendation:</strong> {recommendedFix(f)}</div>
          <div className="small"><strong>Who must act:</strong> {OWNER_LABEL[ownerOf({ severity: f.severity, category: f.category, state: f.state })]}</div>
        </div>
        <div className="acts">
          <span className={`pill ${STATE_PILL[f.state] ?? 'n'}`}>{STATE_LABEL[f.state] ?? f.state}</span>
          {editable && (needsMLR(f)
            ? <><button className="btn sm" onClick={() => decide(f, 'mlr_approve')}>Record MLR approval</button><button className="btn sm ghost" onClick={() => decide(f, 'mlr_reject')}>MLR reject</button></>
            : <><button className="btn sm" onClick={() => decide(f, 'confirm')}>Confirm (fix)</button><button className="btn sm ghost" onClick={() => decide(f, 'accept')}>Accept risk</button></>)}
          {editable && d && <button className="btn ghost sm" onClick={() => post(`/api/decisions/${d.id}/undo`)}>Undo</button>}
          {pg && <Link className="btn sm" href={`/generator?page=${pg.id}${ty ? `&type=${encodeURIComponent(ty)}` : ''}`}>Fix in Schema Generator</Link>}
        </div>
      </div>);
  };

  return (
    <div className="wrap">
      <nav className="crumb" aria-label="Breadcrumb"><Link href="/audits">Projects</Link><span>›</span><span>{a.name}</span></nav>
      <div className="whead">
        <div><h1>{a.name}</h1><div className="sub">{a.startUrl} · {MODE[a.mode]}{a.mode === 'domain' || a.mode === 'sitemap' ? `, up to ${a.pageLimit} pages` : ''}{a.profile?.market ? ` · ${a.profile.market}` : ''}{siteTypeOf(a.profile) ? ` · ${SITE_TYPE[siteTypeOf(a.profile)!.key]}` : ''}</div></div>
        <div className="acts">
          <span className={`pill ${AUDIT_PILL[status] ?? 'n'}`} data-testid="audit-status">{running ? 'In progress' : a.statusLabel}</span>
          {a.status === 'queued' && !running && <><button className="btn" onClick={() => setConfirm({ title: 'Delete this draft?', body: 'The draft and its setup will be removed from Projects. This cannot be undone.', label: 'Delete draft', fn: del })}>Delete draft</button><button className="btn pri" onClick={run}><Icon name="play" />Start audit</button></>}
          {running && <button className="btn" onClick={pause}>Pause audit</button>}
          {!running && ['paused', 'running'].includes(a.displayStatus) && <button className="btn pri" onClick={run}><Icon name="play" />Resume from {STEPS[1][0]}</button>}
          {!running && a.status === 'review' && !failed && <><Link className="btn" href="/audits">Save and exit</Link><button className="btn pri" onClick={complete}>Complete audit</button></>}
          {!running && (a.status === 'complete' || failed) && <button className="btn" onClick={rerun}>Run again</button>}
        </div>
      </div>

      <div className="stepper">{STEPS.map(([t, d], i) => {
        const isDone = a.status === 'complete' || (step > i && !(failed && i >= 2)), cur = !isDone && step === i;
        return <div key={t} className={`stp ${isDone ? 'done' : ''} ${cur ? 'cur' : ''} ${cur && status === 'paused' ? 'paused' : ''} ${cur && status === 'running' ? 'run' : ''}`} title={d}><i>{isDone ? '✓' : i + 1}</i><div><b>{t}</b><span>{cur && status === 'paused' ? 'Paused · ' : ''}{stepSub[i]}</span></div></div>;
      })}</div>

      {failed && (
        <div className="errbox" role="alert" style={{ marginBottom: 16 }}><b>Failed: no pages retrieved.</b> {a.failReason} The audit cannot be completed and is not shown on the Dashboard. Check the URL or scope, then use <b>Run again</b>.</div>)}

      {(running || ['running', 'paused'].includes(status)) && (
        <div className="card run" style={{ marginBottom: 16 }}>
          <div className="sech"><h2>{running ? 'Retrieving and validating pages' : 'Paused'}</h2><span className="r small muted">{pct}% complete</span></div>
          <div className="bar"><u style={{ width: `${pct}%` }} /></div>
          <div className="prog" style={{ marginBottom: 0 }}>
            <div className={`pst ${running ? 'run' : ''}`}><i />Page retrieval and validation: {done + excluded} of {s.urls.length || '…'} URLs ({done} analysed, {excluded} excluded)</div>
            <div className="pst"><i />Findings review</div>
          </div>
          <p className="small muted" style={{ margin: '8px 0 0' }}>{status === 'paused' && !running ? `Paused. Resuming continues from URL ${done + excluded + 1}; completed work is kept.` : 'Progress is saved after every page. You can pause and return from Projects at any time.'}</p>
        </div>)}
      {msg && <div className="note">{msg}</div>}
      {err && <div className="errbox" role="alert">{err}</div>}

      {!failed && a.status !== 'queued' && (
        <div className="kpis">
          <div className="kpi hero"><b data-testid="kpi-health">{m.health == null ? '–' : `${m.health}%`}</b><span className="kl">Schema health score</span>
            <span className="ksub">{m.health == null ? 'Not measured: no item expected on the analysed pages' : <>{(m.healthTiers ?? []).map((t: any) => `${TIER_LABEL[t.tier as 'must']} ${t.score == null ? '–' : `${Math.round(t.score * 100)}%`}`).join(' · ')} · average of {m.healthPages} page{m.healthPages === 1 ? '' : 's'}</>}</span>
            <span className={`ksub ${m.healthBlocked ? 'critical' : ''}`}><strong>Blocked items: {m.healthBlocked ?? 0}</strong> (not part of the score)</span>
            {m.health != null && <HowCalculated site={s.site} pages={s.pages.map((p: any) => ({ id: p.id, path: p.path, pageType: p.pageType, health: p.health }))} />}</div>
          <div className={`kpi ${m.bySeverity.blocked ? 'bad' : ''}`}><b>{m.bySeverity.blocked}</b><span className="kl">Blocked findings</span><span className="ksub">{m.bySeverity.high} high · {m.bySeverity.medium} medium · {m.blocked} blocked page(s)</span></div>
          <div className="kpi"><b>{m.keyTypeCoverage == null ? '–' : `${m.keyTypeCoverage}%`}</b><span className="kl">Coverage of key schema types</span><span className="ksub">Recommended primary types present</span></div>
          <div className="kpi"><b>{s.pages.length ? m.opportunities : '–'}</b><span className="kl">Schema opportunities</span><span className="ksub">Missing recommended types</span></div>
          <div className="kpi"><b>{s.pages.length}</b><span className="kl">Pages validated</span><span className="ksub">{excluded} excluded · GEO {m.geo == null ? '–' : `${m.geo}%`}</span></div>
        </div>)}

      {a.status !== 'queued' && (
        <div className="card">
          <div className="sech">
            <div className="seg" role="tablist">{TABS.map((t) => {
              const locked = t !== 'Pages' && !s.pages.length;
              return <button key={t} role="tab" aria-selected={tab === t} disabled={locked} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}{t === 'Pages' ? ` ${s.pages.length}/${s.urls.length}` : t === 'Findings review' && !locked ? ` (${allF.length})` : ''}</button>;
            })}</div>
            <span className="r small muted">{!s.pages.length ? 'Findings are available after validation' : `MLR queue: ${m.mlrQueue}`}</span>
          </div>

          {tab === 'Pages' && (!s.pages.length && !s.urls.some((u: any) => u.state !== 'pending') ? (
            <div className="lockbox"><Icon name="empty" /><div><b>No pages yet</b>{running ? 'Retrieving pages…' : 'Pages appear here as they are retrieved.'}</div></div>
          ) : (
            <div className="pgl" data-testid="pages-table">
              <div className="pgh"><span>Page</span><span>Current schema</span><span>Health score</span><span>Status</span></div>
              {[...s.urls.filter((u: any) => u.state !== 'pending'), ...s.pages.filter((p: any) => !s.urls.some((u: any) => u.url === p.reqUrl)).map((p: any) => ({ id: `p-${p.id}`, url: p.reqUrl, state: 'done' }))].map((u: any) => {
                const p = u.state === 'done' ? s.pages.find((x: any) => x.reqUrl === u.url) ?? s.pages.find((x: any) => x.url === u.url.replace(/#.*$/, '')) : null;
                if (p) return (
                  <div key={u.id} className="pgr click" data-path={p.path} tabIndex={0} role="button" aria-label={`Open ${p.path}`} onClick={() => setDrawer({ pid: p.id, tab: 'issues' })} onKeyDown={(e) => e.key === 'Enter' && setDrawer({ pid: p.id, tab: 'issues' })}>
                    <span><b className="mono">{p.path}</b><small className="muted">{p.pageType} · {p.audience}</small></span>
                    <span data-l="Current schema">{p.present.length ? p.present.filter((t: string) => !['ListItem', 'Question', 'Answer'].includes(t)).map((t: string) => <span key={t} className="t">{t}</span>) : <span className="muted small">None</span>}
                      {p.missing.length > 0 && <small className="muted">Missing: {p.missing.join(', ')}</small>}</span>
                    <span data-l="Health score"><Meter v={p.health ? p.health.pct : null} />{!p.health && <small className="muted">Not measured</small>}</span>
                    <span data-l="Status"><span className={`pill ${p.statusClass}`}>{p.status.replace(' – medical conflict', '')}</span></span>
                  </div>);
                return (
                  <div key={u.id} className="pgr"><span className="mono small">{new URL(u.url).pathname}</span>
                    <span className="span3 small muted"><span className={`pill ${u.state === 'error' ? 'critical' : 'n'}`}>{u.state === 'error' ? 'Not retrieved' : 'Excluded'}</span> {u.reason}</span></div>);
              })}
              {pending > 0 && <p className="small muted" style={{ marginTop: 8 }}>{pending} more URL{pending > 1 ? 's' : ''} to retrieve.</p>}
            </div>))}

          {tab === 'Findings review' && (
            <>
              <div className="explain">
                <div><b>Where these findings come from</b><p>They were raised automatically during schema validation, when the agent checked the {s.pages.length} retrieved page(s) of this audit against Schema.org, Google and pharma compliance rules, and against the schema types each page should have. No change has been made to the live site.</p></div>
                <div><b>What to do</b><p>Record a decision for each finding. <strong>MLR findings</strong> involve medical or promotional content and need approval from Medical, Legal and Regulatory review. <strong>Technical findings</strong> are confirmed by the SEO or web owner. Then complete the audit.</p></div>
              </div>
              <div className="revbar"><div className="bar"><u style={{ width: `${m.decidable ? Math.round((m.decided / m.decidable) * 100) : 100}%` }} /></div><span className="small"><b>{m.decided} of {m.decidable}</b> decisions recorded · {m.mlrQueue} awaiting MLR</span></div>
              <div className="seg" style={{ margin: '8px 0' }}>
                {(['all', 'blocked', 'high', 'medium', 'low'] as const).map((k) => <button key={k} className={sevFilter === k ? 'on' : ''} onClick={() => setSevFilter(k)}>{k === 'all' ? 'All' : SEVERITY_LABEL[k]}</button>)}
              </div>
              {!findings.length ? <div className="empty">No findings{sevFilter !== 'all' ? ' at this severity' : ''}.</div> : <>
                {mlrF.length > 0 && <><h3 className="fgrp">Requires MLR approval <span>{mlrF.length}</span></h3>{mlrF.map((f: any) => <FindingRow key={f.id} f={f} />)}</>}
                {neF.length > 0 && <><h3 className="fgrp">Not exportable <span>{neF.length}</span></h3><p className="small muted">Blocked: these keep the page's schema out of every export until they are fixed and the page is re-checked.</p>{neF.map((f: any) => <FindingRow key={f.id} f={f} />)}</>}
                {techF.length > 0 && <><h3 className="fgrp">Technical review – SEO / web team <span>{techF.length}</span></h3>{techF.map((f: any) => <FindingRow key={f.id} f={f} />)}</>}
              </>}
              <p className="small muted" style={{ marginTop: 12 }}>A decision is a review record. Findings resolve when a re-crawl no longer shows them.</p>
            </>)}

          {tab === 'GEO readiness' && (
            <div className="tw"><table>
              <thead><tr><th>Check</th><th>Result</th><th>Detail</th></tr></thead>
              <tbody>{s.geo.map((g: any) => (
                <tr key={g.key}><td><b>{g.key}</b><div className="small muted">{g.desc}</div></td>
                  <td><span className={`pill ${g.state === 'pass' ? 'ok' : g.state === 'warn' ? 'medium' : g.state === 'na' ? 'n' : 'critical'}`}>{g.state === 'pass' ? 'Pass' : g.state === 'warn' ? 'Check' : g.state === 'na' ? 'N/A' : 'Fail'}</span></td>
                  <td className="small">{g.detail}</td></tr>))}</tbody>
            </table><p className="small muted">GEO readiness = passed ÷ applicable checks ({m.geoPassed} of {m.geoCounted}). N/A checks are not counted. It is a technical checklist computed from the retrieved HTML and does not predict AI citations or rankings.</p></div>)}

          {tab === 'Decisions' && (
            <div className="tw">{!s.decisions.length ? <p className="muted">No decisions yet.</p> : <table>
              <thead><tr><th>When</th><th>Decision</th><th>Detail</th><th /></tr></thead>
              <tbody>{[...s.decisions].reverse().map((d: any) => {
                const f = s.findings.find((x: any) => x.id === d.findingId);
                return (<tr key={d.id} style={d.undone ? { opacity: .5 } : undefined}>
                  <td className="small">{new Date(d.createdAt).toLocaleString()}</td>
                  <td><b>{d.kind.replace('_', ' ')}</b>{d.undone && <span className="pill n" style={{ marginLeft: 6 }}>Undone</span>}</td>
                  <td className="small">{f ? `${f.message} · ${pageOf(f.pageId)?.path ?? ''}` : d.payload.key ? `${d.payload.key} (${d.payload.reference})` : d.kind === 'confirm_type' ? `${d.payload.from?.pageType} → ${d.payload.to?.pageType ?? d.payload.from?.pageType}` : ''}{d.payload.note ? ` · “${d.payload.note}”` : ''}</td>
                  <td>{editable && !d.undone && <button className="lnk" onClick={() => post(`/api/decisions/${d.id}/undo`)}>Undo</button>}</td></tr>);
              })}</tbody></table>}</div>)}
        </div>)}

      {s.pages.length > 0 && !running && (
        <div className="gacts">
          <Link className="btn sm" href={`/audits/${id}/report`}><Icon name="file" />Report</Link>
          <a className="btn sm" href={`/api/audits/${id}/export?format=xlsx`} data-testid="export-xlsx"><Icon name="dl" />Excel</a>
          <a className="btn sm" href={`/api/audits/${id}/export?format=csv`}><Icon name="dl" />CSV</a>
          <a className="btn sm" href={`/api/audits/${id}/export?format=jsonld`} data-testid="export-jsonld"><Icon name="dl" />JSON-LD drafts</a>
        </div>)}

      <details className="more card" style={{ marginTop: 16 }}><summary>Audit setup</summary>
        <dl className="sumdl">
          <dt>Domains in scope</dt><dd className="mono">{Array.isArray(a.profile?.domains) ? a.profile.domains.join(', ') : a.profile?.domains || new URL(a.origin).hostname}</dd>
          <dt>Scope</dt><dd>{MODE[a.mode]}: <span className="mono">{a.profile?.sitemapUrl || a.startUrl}</span>{a.mode === 'domain' || a.mode === 'sitemap' ? ` (limit ${a.pageLimit})` : ''}</dd>
          {a.profile?.market && <><dt>Market</dt><dd>{a.profile.market}</dd></>}
          {siteTypeOf(a.profile) && <><dt>Site type</dt><dd>{SITE_TYPE[siteTypeOf(a.profile)!.key]} ({siteTypeOf(a.profile)!.key}, {siteTypeOf(a.profile)!.how}){siteTypeOf(a.profile)!.how === 'detected' && a.profile.siteTypeReason ? `. ${a.profile.siteTypeReason}` : ''} Sets which rule categories (Must-have, Should-have, Optional, Conditional, Restricted, Not allowed) apply.</dd></>}
          <dt>Brand profile</dt><dd>{a.profile?.brand || '–'}{a.profile?.molecule ? ` (${a.profile.molecule})` : ''}{a.profile?.organisation ? ` · ${a.profile.organisation}` : ''}</dd>
          <dt>Created</dt><dd>{new Date(a.createdAt).toLocaleString()}</dd>
          {a.robotsNote && <><dt>Site access (robots.txt)</dt><dd>{a.robotsNote}</dd></>}
        </dl>
      </details>
      <details className="more card" style={{ marginTop: 12 }}><summary>Activity log ({s.events.length}) and URLs ({s.urls.length})</summary>
        <div className="runs" style={{ marginTop: 8 }}>{[...s.events].reverse().map((e: any) => <div key={e.id}><span className="muted lt">{new Date(e.createdAt).toLocaleString()}</span><span className={e.level === 'error' ? 'critical' : ''}>{e.message}</span></div>)}</div>
        <div className="tw" style={{ marginTop: 12 }}><table>
          <thead><tr><th>URL</th><th>State</th></tr></thead>
          <tbody>{s.urls.map((u: any) => <tr key={u.id}><td className="small mono">{u.url}</td><td><span className={`pill ${u.state === 'done' ? 'ok' : u.state === 'pending' ? 'n' : 'medium'}`}>{u.state}</span>{u.reason && <div className="small muted">{u.reason}</div>}</td></tr>)}</tbody>
        </table></div>
      </details>

      {drawer && pageOf(drawer.pid) && <PageDrawer p={pageOf(drawer.pid)} tab={drawer.tab} setTab={(t) => setDrawer({ ...drawer, tab: t })} onClose={() => setDrawer(null)}
        findings={s.findings.filter((f: any) => f.pageId === drawer.pid && (f.severity !== 'note' || f.layer === 'pharma'))} editable={editable} setType={setType} approve={approve} />}
      {confirm && <Modal title={confirm.title} onClose={() => setConfirm(null)} actions={<><button className="btn" onClick={() => setConfirm(null)}>Cancel</button><button className="btn pri" onClick={confirm.fn}>{confirm.label}</button></>}><p>{confirm.body}</p></Modal>}
    </div>
  );
}

function TypeStates({ p }: { p: any }) {
  if (!p.types?.length) return <p className="small muted">No schema types recommended.</p>;
  return (
    <div className="tw"><table className="small"><thead><tr><th>Schema type</th><th>State</th><th>Why recommended · current schema</th></tr></thead><tbody>
      {p.types.map((t: any) => (
        <tr key={t.type}><td className="mono" style={{ whiteSpace: 'nowrap' }}>{t.type}<div className="faint" style={{ fontSize: 11 }}>{t.role === 'present' ? 'In current schema' : t.role}</div></td>
          <td style={{ whiteSpace: 'nowrap' }}><span className={`tag ${TSTATE[t.state]}`}>{t.state}</span></td>
          <td>{t.why && <div><b>Why recommended:</b> {t.why}</div>}<div className="muted"><b>Current schema:</b> {t.current}</div></td></tr>))}
    </tbody></table></div>
  );
}

function PageDrawer({ p, tab, setTab, onClose, findings, editable, setType, approve }: { p: any; tab: string; setTab: (t: string) => void; onClose: () => void; findings: any[]; editable: boolean; setType: (id: string, t: string) => void; approve: (id: string, key: string) => void }) {
  const [rec, setRec] = useState<{ json: string; note?: string } | null>(null);
  useEffect(() => {
    if (tab !== 'schema' || rec) return;
    fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pageId: p.id }) })
      .then((r) => r.json()).then((d) => setRec({ json: d.generated?.json ?? '', note: d.generated?.breadcrumbNote ?? undefined })).catch(() => setRec({ json: '' }));
  }, [tab, rec, p.id]);
  const open = findings.filter((f) => !['resolved', 'accepted', 'mlr_approved'].includes(f.state));
  const blocks = p.ldBlocks ?? 0;
  return (
    <Drawer onClose={onClose} title={<><h2 className="mono" style={{ overflowWrap: 'anywhere' }}>{p.path}</h2><div className="small muted" style={{ marginTop: 4 }}>{p.pageType} · {p.audience} · schema health {p.health ? `${p.health.pct}%` : 'not measured'} · <span className={`pill ${p.statusClass}`}>{p.status}</span></div></>}>
      <div className="dtabs">{[['issues', `Issues (${open.length})`], ['score', 'Schema health'], ['schema', 'Current schema'], ['evidence', 'Evidence']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'issues' && (
        <>
          <div className="row" style={{ alignItems: 'end', marginBottom: 12 }}>
            <label className="fl" style={{ flex: '1 1 220px' }}>Page type
              {editable ? <select className="i" value={p.pageType} onChange={(e) => setType(p.id, e.target.value)} aria-label="Page type">{PAGE_TYPES.map((t) => <option key={t}>{t}</option>)}</select> : <div>{p.pageType}</div>}</label>
            <span className="small muted" style={{ flex: '2 1 260px' }}>{p.typeConfirmed ? 'Confirmed by analyst' : 'Suggested'} · Audience {p.audience}{p.classifyReason ? ` · Why: ${p.classifyReason}` : ''}</span>
          </div>
          <h3 style={{ margin: '4px 0 8px' }}>Schema types</h3>
          <TypeStates p={p} />
          <h3 style={{ margin: '16px 0 4px' }}>Open findings</h3>
          {open.length ? open.map((f) => (
            <div className="finding" key={f.id}><div style={{ width: 76 }}><span className={`pill ${f.severity}`}>{SEVERITY_LABEL[f.severity as Severity]}</span></div>
              <div className="g"><b>{f.message}</b>{f.why && <div>{f.why}</div>}<div style={{ color: 'var(--ink)', marginTop: 4 }}><b>Fix:</b> {recommendedFix(f)}</div></div></div>)) : <div className="empty">No open findings on this page.</div>}
        </>)}
      {tab === 'score' && <PageHealthTable h={p.health} />}
      {tab === 'schema' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div><h3 style={{ marginBottom: 8 }}>Current schema{blocks > 1 ? ` (${blocks} JSON-LD blocks combined into one @graph)` : ''}</h3>{p.existingJsonld ? <JsonBlock text={p.existingJsonld} /> : <p className="muted">None found in the server HTML.</p>}</div>
          {rec?.json && p.existingJsonld && <div><h3 style={{ marginBottom: 4 }}>Changes vs current schema</h3><p className="small muted" style={{ margin: 0 }}>What publishing the recommended draft would change on this page.</p><DeltaList d={markupDelta(p.existingJsonld, rec.json)} /></div>}
          <div><h3 style={{ marginBottom: 8 }}>Recommended schema <span className="small muted">(draft, human review required)</span></h3>{!rec ? <p className="muted">Generating…</p> : rec.json ? <JsonBlock text={rec.json} /> : <p className="muted">Could not generate a draft.</p>}{rec?.note && <p className="small muted" style={{ marginTop: 6 }}>{rec.note}</p>}</div>
        </div>)}
      {tab === 'evidence' && (
        <>
          <p className="small muted">Every generated value is either detected on this page or pre-filled from the approved brand profile. Gated medical values are never output without MLR approval.</p>
          <div className="tw"><table><thead><tr><th>Property</th><th>Value</th><th>Source</th></tr></thead><tbody>
            {p.evidence.map((e: any) => (
              <tr key={e.key}><td className="mono small">{e.key}</td><td className="small">{e.value.slice(0, 200)}{e.section && <div className="small muted">Source section: <b>{e.section}</b></div>}</td>
                <td className="mono small muted">{e.selector}<div>{e.source === 'approved' ? <span className="pill ok">MLR approved</span> : p.gated.some((g: any) => g.key === e.key) ? <>
                  <span className="pill n">Approval required</span>{editable && <button className="lnk" onClick={() => approve(p.id, e.key)}>Record MLR approval</button>}</> : e.source}</div></td></tr>))}
            <tr><td className="mono small">dosing, indication, efficacy, safety</td><td colSpan={2} className="small critical">Not generated without an approved source and MLR approval</td></tr>
          </tbody></table></div>
        </>)}
      <div style={{ marginTop: 18, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Link className="btn pri" href={`/generator?page=${p.id}`}>Open in Schema Generator</Link>
        <Link className="btn" href={`/validator?page=${p.id}`}>Validate current schema</Link>
      </div>
    </Drawer>
  );
}
