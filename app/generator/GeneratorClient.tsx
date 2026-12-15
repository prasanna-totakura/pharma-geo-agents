'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { ValidationResult } from '@/lib/schema/types';
import type { GenerateResult, FieldRow } from '@/lib/schema/generator';
import { PAGE_TYPES } from '@/lib/schema/pageTypes';
import { FindingList, ScoreCard } from '@/components/Validation';
import { Icon } from '@/components/Icon';

type PageInfo = { id: string; url: string; title: string; pageType: string; audience: string; typeConfirmed: boolean; classifyReason: string; existingJsonld: string; auditId: string };
type Resp = { generated: GenerateResult; validation: ValidationResult; aiNote: string; llmEnabled: boolean; page: PageInfo; live: { score: number; blocked: boolean; findings: number } | null };
const STATE_CLS: Record<string, string> = { Detected: 'ok', 'Pre-filled': 'run', Approved: 'ok', 'Approval required': 'high', Edited: 'medium', Empty: 'n' };

export function GeneratorClient() {
  const q = useSearchParams();
  const router = useRouter();
  const pageId = q.get('page');
  const [url, setUrl] = useState('');
  const [brand, setBrand] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [d, setD] = useState<Resp | null>(null);
  const [types, setTypes] = useState<string[] | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');

  const run = useCallback(async (opts: { types?: string[] | null; edits?: Record<string, string>; ai?: boolean } = {}) => {
    if (!pageId) return;
    setBusy(opts.ai ? 'Asking AI for candidate values…' : 'Generating…'); setErr('');
    const res = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pageId, types: opts.types ?? undefined, edits: opts.edits, ai: opts.ai }) });
    setBusy('');
    const j = await res.json();
    if (!res.ok) { setErr(j.error ?? 'Generation failed.'); return; }
    setD(j);
    if (!opts.types) setTypes(j.generated.types);
  }, [pageId]);

  useEffect(() => { setD(null); setTypes(null); setEdits({}); if (pageId) run(); }, [pageId, run]);

  async function crawl(e: React.FormEvent) {
    e.preventDefault(); setBusy('Crawling the page (robots.txt respected, 10 s timeout)…'); setErr('');
    const res = await fetch('/api/crawl-page', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url, brand: brand || undefined }) });
    setBusy('');
    const j = await res.json();
    if (!res.ok) { setErr(j.error ?? 'Crawl failed.'); return; }
    router.push(`/generator?page=${j.pageId}`);
  }
  async function confirmType(pageType: string, audience: string) {
    await fetch(`/api/pages/${pageId}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pageType, audience }) });
    setTypes(null); setEdits({}); run();
  }
  async function save() {
    const res = await fetch('/api/versions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pageId, jsonld: d!.generated.json, source: Object.keys(edits).length ? 'manual' : 'generated' }) });
    const j = await res.json();
    setMsg(res.ok ? (j.unchanged ? 'No changes since the last saved draft.' : 'Draft version saved (not published).') : j.error);
  }
  function openValidator() {
    const k = `gen-${Date.now()}`;
    try { sessionStorage.setItem(k, d!.generated.json); } catch {}
    router.push(`/validator?page=${pageId}&from=${k}`);
  }
  async function approve(key: string) {
    const ref = prompt(`Record MLR approval for ${key}. Enter the approval reference (MLR job code):`);
    if (!ref) return;
    const res = await fetch(`/api/pages/${pageId}/approve`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, reference: ref }) });
    const j = await res.json();
    if (!res.ok) { setErr(j.error ?? 'Could not record the approval.'); return; }
    setMsg(`MLR approval recorded for ${key}. The value is now included in the draft and flagged for MLR review.`); run({ types, edits });
  }
  const toggle = (t: string) => { const next = types!.includes(t) ? types!.filter((x) => x !== t) : [...types!, t]; setTypes(next); run({ types: next, edits }); };
  const edit = (r: FieldRow, v: string) => setEdits((e) => ({ ...e, [`${r.type}.${r.prop}`]: v }));

  return (
    <div className="wrap">
      <div className="ph"><h1>Schema Generator</h1><span className="sub">Page → evidence → JSON-LD draft → validation</span></div>
      <form className="card" onSubmit={crawl} style={{ marginBottom: 18 }}>
        <div className="row">
          <div style={{ flex: '3 1 320px' }}><label className="fl" htmlFor="u">Public page URL</label><input id="u" className="i" placeholder="https://www.example.com/product" value={url} onChange={(e) => setUrl(e.target.value)} /></div>
          <div><label className="fl" htmlFor="b">Brand (optional, approved)</label><input id="b" className="i" value={brand} onChange={(e) => setBrand(e.target.value)} /></div>
          <button className="btn pri" disabled={!!busy || !url.trim()}><Icon name="search" />Crawl page</button>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>Public http(s) pages only. Private networks, login pages and robots.txt-disallowed paths are refused. No credentials are sent.</p>
      </form>
      {busy && <div className="warnbox">{busy}</div>}
      {err && <div className="errbox">{err}</div>}
      {!pageId && !busy && <div className="card"><p className="muted">Crawl a page, or open one from a project, to generate evidence-backed JSON-LD.</p></div>}
      {d && types && (
        <div className="vgrid">
          <div className="stack">
            <div className="card">
              <h2>Page</h2>
              <p className="mono small" style={{ wordBreak: 'break-all' }}>{d.page.url}</p>
              <p className="small muted">{d.page.title}</p>
              <div className="row" style={{ marginTop: 8 }}>
                <div><label className="fl" htmlFor="pt">Page type</label>
                  <select id="pt" className="i" value={d.page.pageType} onChange={(e) => confirmType(e.target.value, d.page.audience)}>{PAGE_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
                <div><label className="fl" htmlFor="au">Audience</label>
                  <select id="au" className="i" value={d.page.audience} onChange={(e) => confirmType(d.page.pageType, e.target.value)}>{['Patient', 'Clinician', 'General'].map((t) => <option key={t}>{t}</option>)}</select></div>
                {!d.page.typeConfirmed && <button type="button" className="btn" onClick={() => confirmType(d.page.pageType, d.page.audience)}><Icon name="ok" />Confirm</button>}
              </div>
              <p className="small muted" style={{ marginTop: 6 }}>{d.page.typeConfirmed ? 'Confirmed by analyst.' : `Suggested: ${d.page.classifyReason}.`}</p>
              {d.live && <p className="small" style={{ marginTop: 6 }}>Live markup: diagnostic score {d.live.score}{d.live.blocked ? ' · Blocked' : ''} · {d.live.findings} finding(s). <a href={`/validator?page=${d.page.id}`}>Validate live markup</a></p>}
              {!d.live && <p className="small" style={{ marginTop: 6 }}>No live JSON-LD on this page.</p>}
            </div>
            <div className="card">
              <h2>Recommended types</h2>
              {d.generated.recommendations.map((r) => (
                <label key={r.type} className="finding" style={{ cursor: 'pointer' }}>
                  <input type="checkbox" checked={types.includes(r.type)} onChange={() => toggle(r.type)} />
                  <div className="g"><b>{r.type}</b><div>{r.role === 'primary' ? 'Primary' : 'Supporting (evidenced)'}</div></div>
                  <span className={`pill ${r.label.startsWith('Missing') ? 'high' : 'ok'}`}>{r.label}</span>
                </label>
              ))}
              {d.generated.notRecommended.map((t) => <div key={t} className="finding"><span className="pill critical">Present · not recommended</span><div className="g"><b>{t}</b><div>Never on a prescription-medicine page; remove it from the live markup.</div></div></div>)}
            </div>
            <div className="card">
              <h2>Evidence</h2>
              <p className="small muted">Each value comes from the page (with its CSS selector) or the approved profile. Gated medical values stay empty until approved.</p>
              <div className="row" style={{ margin: '8px 0' }}>
                <button className="btn" disabled={!d.llmEnabled || !!busy} onClick={() => run({ types, edits, ai: true })}><Icon name="wand" />Suggest missing values with AI</button>
                {Object.keys(edits).length > 0 && <button className="btn pri" onClick={() => run({ types, edits })}>Apply edits</button>}
              </div>
              {d.aiNote && <p className="small muted">{d.aiNote}</p>}
              <div className="tw"><table><thead><tr><th>Property</th><th>Value</th><th>State</th></tr></thead><tbody>
                {d.generated.rows.filter((r) => r.state !== 'Empty' || ['Drug', 'MedicalCondition', 'MedicalTrial'].includes(r.type)).map((r) => {
                  const k = `${r.type}.${r.prop}`;
                  const gated = r.state === 'Approval required' || r.kind === 'gated';
                  return (
                    <tr key={k}><td className="mono small">{k}</td>
                      <td className="small">{gated ? <span className="muted">{r.state === 'Approved' ? r.value : r.detectedValue ? <>Found on page, awaiting MLR approval <button className="lnk" onClick={() => approve(k)}>Record MLR approval</button></> : '—'}</span>
                        : <input className="i" style={{ minHeight: 34, padding: '4px 8px', fontSize: 13 }} value={edits[k] ?? r.value} onChange={(e) => edit(r, e.target.value)} placeholder="Not on the page" />}
                        {r.detectedValue && r.state === 'Approval required' && <div className="small" style={{ margin: '4px 0' }}>“{r.detectedValue.slice(0, 220)}{r.detectedValue.length > 220 ? '…' : ''}”</div>}
                        {r.section && <div className="small" data-testid="section"><span className="lbl">Source section</span> {r.section}</div>}
                        {r.source && <div className="faint mono" style={{ fontSize: 11 }}>{r.source}</div>}</td>
                      <td><span className={`pill ${STATE_CLS[r.state]}`}>{r.state}</span></td></tr>
                  );
                })}
              </tbody></table></div>
            </div>
          </div>
          <div className="stack">
            <div className="card">
              <h2>Generated JSON-LD (draft)</h2>
              <pre className="code" style={{ padding: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }} id="out">{d.generated.json}</pre>
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn" onClick={() => navigator.clipboard.writeText(d.generated.json)}><Icon name="copy" />Copy</button>
                <button className="btn" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([d.generated.json], { type: 'application/ld+json' })); a.download = 'schema.jsonld'; a.click(); }}><Icon name="dl" />Download</button>
                <button className="btn" onClick={openValidator}><Icon name="shield" />Open in Validator</button>
                <button className="btn pri" onClick={save}>Save draft version</button>
              </div>
              {msg && <p className="small" style={{ marginTop: 8 }}>{msg}</p>}
              {d.generated.missingRequired.length > 0 && <div className="warnbox"><b>Still missing (not invented):</b> {d.generated.missingRequired.map((m) => `${m.type}: ${m.props.join(', ')}`).join('; ')}. Supply approved content to fill these.</div>}
            </div>
            <div className="card"><h2>Validation of the draft</h2><ScoreCard r={d.validation} /><FindingList findings={d.validation.findings} /></div>
            <div className="note"><b>{d.generated.reviewNote}</b></div>
          </div>
        </div>
      )}
    </div>
  );
}
