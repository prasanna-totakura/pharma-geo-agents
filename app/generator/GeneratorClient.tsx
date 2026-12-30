'use client';
import { TypeBlocks } from '@/components/TypeBlocks';
import { CheckerCard, type Checked } from '@/components/Checker';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import type { ValidationResult } from '@/lib/schema/types';
import type { GenerateResult, FieldRow } from '@/lib/schema/generator';
import type { TypeState } from '@/lib/schema/coverage';
import type { Health } from '@/lib/schema/health';
import { PAGE_TYPES } from '@/lib/schema/pageTypes';
import { REPO_GROUPS, GUIDANCE, GOOGLE, APPROVAL_TYPES, requiredFor } from '@/lib/schema/repository.config';
import { markupDelta, lineDiff } from '@/lib/schema/delta';
import { FindingList, ScoreCard } from '@/components/Validation';
import { DeltaList } from '@/components/Delta';
import { HowCalculated } from '@/components/HealthBreak';
import { Icon } from '@/components/Icon';

type PageInfo = { id: string; url: string; title: string; pageType: string; audience: string; typeConfirmed: boolean; classifyReason: string; existingJsonld: string; auditId: string; ldBlocks: number };
type Resp = { generated: GenerateResult; validation: ValidationResult; aiNote: string; llmEnabled: boolean; page: PageInfo; typeStates: TypeState[]; health: Health | null; liveHealth: Health | null; live: { blocked: boolean; findings: number } | null; checked: Checked };
type PageOpt = { id: string; url: string; pageType: string; auditId: string; auditName: string };
type Version = { id: string; source: string; jsonld: string; score: number; blocked: boolean; createdAt: string };

/** Value-source chips, as in the final UI. */
const VS: Record<string, [string, string, string]> = {
  Detected: ['evidence', 'Detected', 'Found in the visible content of this page. The source location is shown below the value.'],
  'Pre-filled': ['config', 'Pre-filled', 'Taken from the approved brand profile of the project, not from this page.'],
  Edited: ['manual', 'Edited', 'Entered or changed manually. The original value is kept and can be restored.'],
  'Approval required': ['gated', 'Approval required', 'Medical property such as dosing or safety. Left empty unless an approved source exists; needs MLR sign-off.'],
  Approved: ['gated', 'MLR approved', 'Recorded MLR approval. The value is included and stays flagged for MLR review.'],
  Empty: ['empty', 'Not found', 'No value was found on the page. Add one, or leave it empty to omit the property.'],
};
const TAG: Record<TypeState['state'], string> = { 'Missing · recommended': 'new', 'Missing · needs MLR approval': 'rec', 'Present · valid': 'ex', 'Present · needs correction': 'fix', 'Present · not recommended': 'no' };
const STATE_DEF: Record<TypeState['state'], string> = {
  'Missing · recommended': 'The page content supports this type, but the current schema does not include it.',
  'Missing · needs MLR approval': 'The page shows label content (safety, indication, contraindications) for this type. Its medical values stay empty until MLR approves the source text.',
  'Present · valid': 'This type is already in the current schema and passes checks.',
  'Present · needs correction': 'This type is in the current schema but has errors or gaps to correct.',
  'Present · not recommended': 'This type is in the current schema but should not be used on this page.',
};
const pretty = (s: string) => { if (!s.trim()) return ''; try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; } };
const pathOf = (u: string) => { try { const x = new URL(u); return x.pathname + x.hash; } catch { return u; } };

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
  const [focus, setFocus] = useState<string | null>(q.get('type'));
  const [connect, setConnect] = useState(true);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [pages, setPages] = useState<PageOpt[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [rawEdit, setRawEdit] = useState<string | null>(null);
  const [showLive, setShowLive] = useState(false);

  const run = useCallback(async (opts: { types?: string[] | null; edits?: Record<string, string>; ai?: boolean; connect?: boolean } = {}) => {
    if (!pageId) return;
    setBusy(opts.ai ? 'Asking AI for candidate values…' : 'Generating…'); setErr('');
    const res = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pageId, types: opts.types ?? undefined, edits: opts.edits, ai: opts.ai, connect: opts.connect }) });
    setBusy('');
    const j = await res.json();
    if (!res.ok) { setErr(j.error ?? 'Generation failed.'); return; }
    setD(j);
    if (!opts.types) setTypes(j.generated.types);
  }, [pageId]);

  const loadVersions = useCallback(async () => {
    if (!pageId) return;
    const r = await fetch(`/api/versions?pageId=${pageId}`); if (r.ok) setVersions((await r.json()).versions);
  }, [pageId]);

  useEffect(() => { fetch('/api/pages').then((r) => r.ok ? r.json() : { pages: [] }).then((j) => setPages(j.pages)); }, []);
  useEffect(() => {
    setD(null); setTypes(null); setEdits({}); setEditing(false); setRawEdit(null); setMsg('');
    if (!pageId) return;
    const t = q.get('type');
    setFocus(t);
    run(t ? { types: undefined } : {}).then(() => undefined);
    loadVersions();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId]);

  // A type asked for in the URL (from "Fix in Schema Generator") is added to the draft once the defaults are known.
  const seeded = useRef(false);
  useEffect(() => {
    if (!d || !types || seeded.current) return;
    seeded.current = true;
    const t = q.get('type');
    if (t && !types.includes(t) && !d.generated.notRecommended.includes(t)) { const next = [...types, t]; setTypes(next); run({ types: next, edits, connect }); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, types]);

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
    setTypes(null); setEdits({}); run({ connect });
  }
  const json = rawEdit ?? d?.generated.json ?? '';
  async function save() {
    const res = await fetch('/api/versions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pageId, jsonld: json, source: rawEdit != null || Object.keys(edits).length ? 'manual' : 'generated' }) });
    const j = await res.json();
    setMsg(res.ok ? (j.unchanged ? 'No changes since the last saved version.' : 'Version saved as a draft (not published).') : j.error);
    loadVersions();
  }
  function openValidator() {
    const k = `gen-${Date.now()}`;
    try { sessionStorage.setItem(k, json); } catch {}
    router.push(`/validator?page=${pageId}&from=${k}`);
  }
  async function approve(key: string) {
    const ref = prompt(`Record MLR approval for ${key}. Enter the approval reference (MLR job code):`);
    if (!ref) return;
    const res = await fetch(`/api/pages/${pageId}/approve`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, reference: ref }) });
    const j = await res.json();
    if (!res.ok) { setErr(j.error ?? 'Could not record the approval.'); return; }
    setMsg(`MLR approval recorded for ${key}. The value is now included in the draft and flagged for MLR review.`); run({ types, edits, connect });
  }
  function pickType(t: string) {
    setFocus(t);
    if (types && !types.includes(t)) { const next = [...types, t]; setTypes(next); run({ types: next, edits, connect }); }
  }
  const toggle = (t: string) => { const next = types!.includes(t) ? types!.filter((x) => x !== t) : [...types!, t]; setTypes(next); run({ types: next, edits, connect }); };
  function saveEdits() { const next = { ...edits, ...draft }; for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k]; setEdits(next); setDraft({}); setEditing(false); setRawEdit(null); run({ types, edits: next, connect }); }
  function restore(k: string) { const next = { ...edits }; delete next[k]; const dr = { ...draft }; delete dr[k]; setDraft(dr); setEdits(next); run({ types, edits: next, connect }); }
  function reset() { setEdits({}); setDraft({}); setEditing(false); setRawEdit(null); setTypes(null); setConnect(true); run({}); }

  const page = pages.find((p) => p.id === pageId);
  const states = d?.typeStates ?? [];
  const focusState = focus ? states.find((s) => s.type === focus) : undefined;
  const rows = useMemo(() => (d?.generated.rows ?? []).filter((r) => !focus || r.type === focus), [d, focus]);
  const live = pretty(d?.page.existingJsonld ?? '');
  const delta = d && live ? markupDelta(live, json) : null;
  const marks = useMemo(() => {
    if (!d) return [] as string[];
    const base = live ? lineDiff(live, json) : json.split('\n').map((l) => ['a', l] as ['a', string]);
    const lines = json.split('\n');
    const vals = Object.values(edits).filter((v) => v.trim().length > 2).map((v) => JSON.stringify(v).slice(1, -1));
    const mine = rawEdit != null ? lineDiff(d.generated.json, rawEdit).filter(([k]) => k !== 'r').map(([k]) => k === 'a') : [];
    return base.filter(([k]) => k !== 'r').map(([k], i) => (mine[i] || vals.some((v) => lines[i]?.includes(v)) ? 'usr' : k === 'a' ? 'new' : ''));
  }, [d, live, json, edits, rawEdit]);
  const lastV = versions[0];
  const unsaved = !lastV || lastV.jsonld !== json;
  const stepNo = !pageId ? 1 : !focus ? 2 : editing ? 3 : 4;

  return (
    <div className="wrap">
      <div className="ph"><h1>Schema Generator</h1><span className="sub">Select a page and schema type, review the values, then generate and save JSON-LD.</span></div>
      {d?.page.auditId && page && (
        <div className="carry"><Icon name="file" /><span>Opened from project <b>{page.auditName}</b>{focus ? <> · Type: <b className="mono">{focus}</b></> : null}</span><Link className="btn sm" href={`/audits/${d.page.auditId}`}>Back to project</Link></div>
      )}
      <details className="card" style={{ marginBottom: 18 }} open={!pageId}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Analyse a new page</summary>
        <form onSubmit={crawl} style={{ marginTop: 10 }}>
          <div className="row">
            <div style={{ flex: '3 1 320px' }}><label className="fl" htmlFor="u">Public page URL</label><input id="u" className="i" placeholder="https://www.example.com/product" value={url} onChange={(e) => setUrl(e.target.value)} /></div>
            <div><label className="fl" htmlFor="b">Brand (optional, approved)</label><input id="b" className="i" value={brand} onChange={(e) => setBrand(e.target.value)} /></div>
            <button className="btn pri" disabled={!!busy || !url.trim()}><Icon name="search" />Crawl page</button>
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>Public http(s) pages only. Private networks, login pages and robots.txt-disallowed paths are refused. No credentials are sent.</p>
        </form>
      </details>
      {busy && <div className="warnbox">{busy}</div>}
      {err && <div className="errbox">{err}</div>}
      {!pageId && !busy && <div className="card"><p className="muted">{q.get('type') ? <>Choose a page to build <b className="mono">{q.get('type')}</b> schema for. Values come only from that page or the approved brand profile.</> : 'Crawl a page, or choose one analysed in a project, to generate evidence-backed JSON-LD.'}</p>
        {pages.length > 0 && <select className="i" defaultValue="" onChange={(e) => e.target.value && router.push(`/generator?page=${e.target.value}${q.get('type') ? `&type=${encodeURIComponent(q.get('type')!)}` : ''}`)}><option value="">Choose an analysed page…</option>{pages.map((p) => <option key={p.id} value={p.id}>{p.auditName} · {pathOf(p.url)} · {p.pageType}</option>)}</select>}</div>}
      {d && types && (
        <div className="gen">
          <div className="card">
            <div className="step done"><i>1</i>Select page</div>
            <label className="flab" htmlFor="gPage">Page URL <span className="hint">Schema recommendations are based on this page&apos;s content and purpose.</span></label>
            <select id="gPage" className="i" style={{ marginTop: 6 }} value={pageId ?? ''} onChange={(e) => router.push(`/generator?page=${e.target.value}`)}>
              {!page && <option value={pageId ?? ''}>{pathOf(d.page.url)}</option>}
              {pages.filter((p) => !page || p.auditId === page.auditId).map((p) => <option key={p.id} value={p.id}>{pathOf(p.url)} · {p.pageType}</option>)}
            </select>
            <div className="row" style={{ marginTop: 8 }}>
              <div><label className="fl" htmlFor="pt">Page type</label>
                <select id="pt" className="i" value={d.page.pageType} onChange={(e) => confirmType(e.target.value, d.page.audience)}>{PAGE_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
              <div><label className="fl" htmlFor="au">Audience</label>
                <select id="au" className="i" value={d.page.audience} onChange={(e) => confirmType(d.page.pageType, e.target.value)}>{['Patient', 'Clinician', 'General'].map((t) => <option key={t}>{t}</option>)}</select></div>
              {!d.page.typeConfirmed && <button type="button" className="btn" onClick={() => confirmType(d.page.pageType, d.page.audience)}><Icon name="ok" />Confirm</button>}
            </div>
            <p className="small muted" style={{ marginTop: 6 }}>{d.page.typeConfirmed ? 'Confirmed by analyst.' : `Suggested: ${d.page.classifyReason}.`}</p>

            <div className={`step ${focus ? 'done' : ''}`}><i>2</i>Choose schema type</div>
            <div className="flab">Schema type <span className="hint">{states.filter((s) => s.role !== 'present').length} recommended for this {d.page.pageType.toLowerCase()}</span></div>
            <TypePicker states={states} value={focus} onPick={pickType} />
            {focus && <Purpose t={focus} st={focusState} pageType={d.page.pageType} rows={d.generated.rows.filter((r) => r.type === focus)} onClear={() => setFocus(null)} />}
            <div style={{ marginTop: 12 }}>
              <div className="flab">Types in the draft</div>
              {states.map((s) => (
                <div key={s.type} className="finding">
                  {s.state === 'Present · not recommended' ? <span style={{ width: 16 }} /> : <input type="checkbox" aria-label={`Include ${s.type}`} checked={types.includes(s.type)} onChange={() => toggle(s.type)} />}
                  <div className="g">
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><button type="button" className="lnk mono" style={{ fontSize: 13.5 }} onClick={() => pickType(s.type)}>{s.type}</button>
                      <span className="small muted">{s.role === 'primary' ? 'Primary' : s.role === 'supporting' ? 'Supporting' : 'In current schema'}</span>
                      <span className={`tag ${TAG[s.state]}`} title={STATE_DEF[s.state]}>{s.state}</span></div>
                    {s.why && <div><b>Why recommended:</b> {s.why}</div>}<div><b>Current schema:</b> {s.current}</div>
                  </div>
                </div>))}
            </div>
            {d.generated.breadcrumbNote && <p className="small muted" style={{ marginTop: 8 }}><b>BreadcrumbList:</b> {d.generated.breadcrumbNote}</p>}

            <div className={`step ${focus ? 'done' : ''}`}><i>3</i>Review and edit values</div>
            <details className="vlegend"><summary>How values are populated</summary><dl>{Object.values(VS).map(([c, l, t]) => <Fragment key={l}><dt><span className={`vs vs-${c}`}>{l}</span></dt><dd>{t}</dd></Fragment>)}</dl></details>
            {rawEdit != null ? <div className="msg note lockmsg">The JSON-LD was edited directly, so these values are locked.<button type="button" className="btn sm" onClick={() => setRawEdit(null)}>Discard JSON-LD edits</button></div> :
              <div className={`edbar ${editing ? 'on' : ''}`}>{editing ? <><span className="pill medium">Editing</span><span className="small muted grow">Gated medical values stay locked until MLR approval is recorded.</span><button type="button" className="btn sm" onClick={() => { setDraft({}); setEditing(false); }}>Discard</button><button type="button" className="btn sm pri" onClick={saveEdits}>Save changes</button></>
                : <><span className="small muted grow">Values are read-only until you choose Edit values.</span><button type="button" className="btn sm" onClick={() => setEditing(true)}>Edit values</button></>}</div>}
            {rows.length === 0 && <p className="small muted">{focus === 'BreadcrumbList' ? (d.generated.breadcrumbNote ?? 'Built from the breadcrumb trail visible on the page.') : focus ? `${focus} is not in the draft yet. Tick it in the table above to include it.` : 'Choose a schema type to see its properties and values.'}</p>}
            {([['Required', (r: FieldRow) => requiredFor(r.type).includes(r.prop) && r.kind !== 'gated'], ['Optional', (r: FieldRow) => !requiredFor(r.type).includes(r.prop) && r.kind !== 'gated' && r.state !== 'Approval required'], ['Approval required', (r: FieldRow) => r.kind === 'gated' || r.state === 'Approval required']] as const).map(([label, pred]) => {
              const rs = rows.filter(pred); if (!rs.length) return null;
              return <Fragment key={label}><div className="fgh">{label} <span>{rs.length}</span></div>{rs.map((r) => <FieldLine key={`${r.type}.${r.prop}`} r={r} editing={editing && rawEdit == null} edited={`${r.type}.${r.prop}` in edits} value={draft[`${r.type}.${r.prop}`] ?? edits[`${r.type}.${r.prop}`] ?? r.value}
              onChange={(v) => setDraft((x) => ({ ...x, [`${r.type}.${r.prop}`]: v }))} onRestore={() => restore(`${r.type}.${r.prop}`)} onApprove={() => approve(`${r.type}.${r.prop}`)} />)}</Fragment>;
            })}
            <label className="ctxsw"><input type="checkbox" checked={connect} onChange={(e) => { setConnect(e.target.checked); run({ types, edits, connect: e.target.checked }); }} /><span><b>Connect to site entities</b><br /><span className="small muted">Keeps the page, website and organisation nodes so every @id reference resolves and this entity links to the rest of the domain.</span></span></label>
            <div className="row" style={{ margin: '10px 0' }}>
              <button className="btn" disabled={!d.llmEnabled || !!busy} onClick={() => run({ types, edits, ai: true, connect })}><Icon name="wand" />Suggest missing values with AI</button>
              {d.aiNote && <span className="small muted">{d.aiNote}</span>}
            </div>
            <div className="gacts"><button type="button" className="btn" onClick={reset}>Reset to detected values</button><button type="button" className="btn" onClick={save}>Save schema</button><button type="button" className="btn pri" onClick={() => run({ types, edits, connect })}><Icon name="wand" />Generate JSON-LD</button></div>
            {msg && <p className="small" style={{ marginTop: 8 }}>{msg}</p>}

            <h3 style={{ marginTop: 22 }}>Saved versions</h3>
            {!versions.length ? <p className="small muted">No saved versions yet. Saving keeps a draft; nothing is published.</p> :
              <div className="tw"><table><thead><tr><th>Version</th><th>Saved</th><th>Source</th><th></th></tr></thead><tbody>
                {versions.map((v, i) => <tr key={v.id}><td>v{versions.length - i}{i === 0 && <span className="pill ok" style={{ marginLeft: 6 }}>Latest</span>}</td><td className="small">{new Date(v.createdAt).toLocaleString()}</td><td className="small">{v.source}</td>
                  <td>{v.jsonld !== json && <button type="button" className="lnk" onClick={() => { setRawEdit(pretty(v.jsonld)); setMsg(`Restored v${versions.length - i} into the preview. Save to keep it as the latest version.`); }}>Restore</button>}</td></tr>)}
              </tbody></table></div>}
          </div>

          <div className="card">
            <div className="pvh"><div><h3>JSON-LD preview</h3>
              <div className="pvs">{focus && <span className="t">{focus}</span>}<span>{json.split('\n').length} lines</span>{rawEdit != null && <span className="pill medium">JSON-LD edited</span>}{lastV ? (unsaved ? <span className="pill high">Unsaved changes</span> : <span className="pill ok">Saved · v{versions.length}</span>) : <span className="pill n">Not saved</span>}</div></div>
              <div className="tools row">
                <button className="btn sm" onClick={() => navigator.clipboard.writeText(json)}><Icon name="copy" />Copy</button>
                <button className="btn sm" onClick={() => setRawEdit(rawEdit == null ? json : null)}>{rawEdit == null ? 'Edit JSON-LD' : 'Cancel editing'}</button>
                <button className="btn sm" disabled={!d.checked.exportable || rawEdit != null} title={d.checked.exportable ? '' : 'Not exportable until the checker passes'} onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/ld+json' })); a.download = 'schema.jsonld'; a.click(); }}><Icon name="dl" />Download</button>
              </div></div>
            <div className="chgkey"><span><i className="k-new" />Not in the current schema</span><span><i className="k-usr" />Edited by you</span></div>
            {rawEdit != null ? <textarea className="i code" style={{ minHeight: 380, width: '100%', fontFamily: 'var(--mono)', fontSize: 12.5 }} value={rawEdit} onChange={(e) => setRawEdit(e.target.value)} aria-label="Edit JSON-LD" />
              : <pre className="code" id="out" style={{ padding: '10px 0', maxHeight: 520, overflow: 'auto' }}>{json.split('\n').map((l, i) => <div key={i} className={`ln ${marks[i] ?? ''}`}><i>{i + 1}</i><span>{l}</span></div>)}</pre>}

            <TypeBlocks json={json} states={states} />

            <h3 style={{ marginTop: 16 }}>Schema health if published</h3>
            <p style={{ margin: '4px 0' }}><b style={{ fontSize: 26 }}>{d.health ? `${d.health.pct}%` : '–'}</b>{' '}
              <span className="small muted">Current schema now: {d.liveHealth ? `${d.liveHealth.pct}%` : live ? '–' : 'no structured data'}</span>{' '}
              {d.health && <HowCalculated page={d.health} path={pathOf(d.page.url)} />}</p>
            <p className="small muted">Weighted score for this page: Must-have 60, Should-have 30, Optional 10. Blocked items are shown separately.</p>

            <h3 style={{ marginTop: 16 }}>Changes vs current schema</h3>
            {!live ? <p className="small muted">The live page has no JSON-LD, so everything in the preview is new.</p> : <><DeltaList d={delta} />
              <button type="button" className="lnk" onClick={() => setShowLive(!showLive)}>{showLive ? 'Hide' : 'Show'} live JSON-LD{d.page.ldBlocks > 1 ? ` (${d.page.ldBlocks} blocks combined)` : ''}</button>
              {showLive && <pre className="code" style={{ padding: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 320, overflow: 'auto' }}>{live}</pre>}</>}

            {d.generated.missingRequired.length > 0 && <div className="warnbox" style={{ marginTop: 12 }}><b>Still missing (not invented):</b> {d.generated.missingRequired.map((m) => `${m.type}: ${m.props.join(', ')}`).join('; ')}. Supply approved content to fill these.</div>}
            <details style={{ marginTop: 14 }}><summary style={{ cursor: 'pointer', fontWeight: 600 }}>Validation of the draft ({d.validation.blocked ? 'Blocked' : 'not blocked'})</summary><ScoreCard r={d.validation} /><FindingList findings={d.validation.findings} /></details>
            <div style={{ marginTop: 14 }}><CheckerCard c={d.checked} /></div>
            <div className="note" style={{ marginTop: 12 }}><b>{d.generated.reviewNote}</b></div>
          </div>
        </div>
      )}
      {d && (
        <div className="stepbar">
          <span className="where">Step {stepNo} of 4 · {['Select page', 'Choose schema type', 'Review and edit values', 'Generate and validate'][stepNo - 1]}</span>
          <span className="ctx">{page && <span className="cchip"><b>Project</b> {page.auditName}</span>}<span className="cchip"><b>Page</b> {pathOf(d.page.url)}</span><span className="cchip"><b>Type</b> {d.page.pageType}</span></span>
          {d.page.auditId && <Link className="btn" href={`/audits/${d.page.auditId}`}>Previous: project</Link>}
          <button className="btn pri" onClick={openValidator}><Icon name="shield" />Validate schema</button>
        </div>
      )}
    </div>
  );
}

function FieldLine({ r, editing, edited, value, onChange, onRestore, onApprove }: { r: FieldRow; editing: boolean; edited: boolean; value: string; onChange: (v: string) => void; onRestore: () => void; onApprove: () => void }) {
  const gated = r.kind === 'gated' || r.state === 'Approval required';
  const req = requiredFor(r.type).includes(r.prop);
  const st = edited ? 'Edited' : r.state;
  const [c, l, t] = VS[st] ?? VS.Empty;
  const locked = gated && r.state !== 'Approved';
  const k = `${r.type}.${r.prop}`;
  return (
    <div className={`fld ${gated ? 'gated' : ''} ${req && !value.trim() ? 'miss' : ''} ${editing && !locked ? 'ed' : ''}`}>
      <label htmlFor={`gf-${k}`}>{k}{req && <span className="tag no">Required</span>}{gated && <span className="tag fix">MLR</span>}</label>
      <div className="fv">
        <input id={`gf-${k}`} value={locked ? '' : value} readOnly={!editing || locked} placeholder={locked ? 'Needs approved source' : editing ? (req ? 'Enter a value from the page' : 'Optional') : 'No value'} onChange={(e) => onChange(e.target.value)} />
        <span className={`vs vs-${c}`} title={t}>{l}</span>
      </div>
      <span className="src">
        {locked && r.detectedValue ? <>Found on page, awaiting MLR approval: “{r.detectedValue.slice(0, 160)}{r.detectedValue.length > 160 ? '…' : ''}” <button type="button" className="lnk" onClick={onApprove}>Record MLR approval</button></> : null}
        {!locked && r.section ? <>Source section: {r.section} </> : null}
        {!locked && r.source ? <span className="mono">{r.source}</span> : null}
        {edited && <button type="button" className="lnk" onClick={onRestore}>Restore original</button>}
      </span>
    </div>
  );
}

function TypePicker({ states, value, onPick }: { states: TypeState[]; value: string | null; onPick: (t: string) => void }) {
  const [open, setOpen] = useState(false);
  const [qq, setQ] = useState('');
  const [all, setAll] = useState<string[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open && !all.length) fetch('/api/vocab').then((r) => r.json()).then((j) => setAll(j.types ?? [])).catch(() => {}); }, [open, all.length]);
  useEffect(() => { const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const m = (t: string) => !qq || t.toLowerCase().includes(qq.toLowerCase());
  const rec = states.filter((s) => s.role !== 'present' && m(s.type));
  const cur = states.filter((s) => s.role === 'present' && !['Question', 'Answer', 'ListItem'].includes(s.type) && m(s.type));
  const seen = new Set(states.map((s) => s.type));
  const repo = REPO_GROUPS.flatMap((g) => g[3].filter((t) => !seen.has(t) && m(t)).map((t) => [t, g[1]] as const));
  const repoSet = new Set(REPO_GROUPS.flatMap((g) => g[3]));
  const other = qq.length >= 2 ? all.filter((t) => !seen.has(t) && !repoSet.has(t) && m(t)).slice(0, 40) : [];
  const st = states.find((s) => s.type === value);
  const pick = (t: string) => { onPick(t); setOpen(false); setQ(''); };
  return (
    <div className={`cb ${open ? 'open' : ''}`} ref={ref} style={{ marginTop: 6 }}>
      <button type="button" className="cb-trigger" aria-expanded={open} onClick={() => setOpen(!open)}>
        {value ? <><span className="ty">{value}</span>{st && <span className={`tag ${TAG[st.state]}`}>{st.state}</span>}<span className="sp" /></> : <span className="phd">Choose a schema type…</span>}
        <span className="chev">▾</span>
      </button>
      <div className="cb-panel" role="listbox">
        <div className="cb-search"><Icon name="search" /><input autoFocus placeholder="Search types, e.g. Drug, FAQ, trial" value={qq} onChange={(e) => setQ(e.target.value)} aria-label="Search schema types" /></div>
        <div className="cb-list">
          {rec.length > 0 && <div className="cb-grp star">Recommended for this page<span>{rec.length}</span></div>}
          {rec.map((s) => <div key={s.type} className={`cb-opt ${value === s.type ? 'sel' : ''}`} onClick={() => pick(s.type)} role="option" aria-selected={value === s.type}>
            <span className="ck">✓</span><b>{s.type}</b><span className="tags"><span className={`tag ${TAG[s.state]}`}>{s.state}</span></span><span className="why">{s.why}</span></div>)}
          {cur.length > 0 && <div className="cb-grp">Also in the current schema<span>{cur.length}</span></div>}
          {cur.map((s) => <div key={s.type} className={`cb-opt ${value === s.type ? 'sel' : ''}`} onClick={() => pick(s.type)} role="option" aria-selected={value === s.type}>
            <span className="ck">✓</span><b>{s.type}</b><span className="tags"><span className={`tag ${TAG[s.state]}`}>{s.state}</span></span><span className="d">{s.current}</span></div>)}
          {repo.length > 0 && <div className="cb-grp">Pharma Schema Repository<span>{repo.length}</span></div>}
          {repo.map(([t, g]) => <div key={t} className={`cb-opt ${value === t ? 'sel' : ''}`} onClick={() => pick(t)} role="option" aria-selected={value === t}>
            <span className="ck">✓</span><b>{t}</b><span className="tags"><span className="tag cat">{g}</span>{APPROVAL_TYPES.has(t) && <span className="tag fix">Approval</span>}</span>{GUIDANCE[t] && <span className="d">{GUIDANCE[t]}</span>}</div>)}
          {other.length > 0 && <div className="cb-grp">Other Schema.org types · no repository guidance<span>{other.length}</span></div>}
          {other.map((t) => <div key={t} className="cb-opt" onClick={() => pick(t)} role="option" aria-selected={false}><span className="ck">✓</span><b>{t}</b><span className="tags"><span className="tag no">Not in repository</span></span></div>)}
          {!rec.length && !cur.length && !repo.length && !other.length && <div className="cb-none">No matching types{qq.length < 2 ? '' : ` for “${qq}”`}.</div>}
        </div>
        <div className="cb-foot"><span>Type 2+ letters to search all Schema.org types</span></div>
      </div>
    </div>
  );
}

function Purpose({ t, st, pageType, rows, onClear }: { t: string; st?: TypeState; pageType: string; rows: FieldRow[]; onClear: () => void }) {
  const g = GOOGLE[t];
  const grp = REPO_GROUPS.find((x) => x[3].includes(t));
  const req = requiredFor(t);
  const filled = req.filter((p) => rows.some((r) => r.prop === p && r.value.trim())).length;
  const gated = rows.filter((r) => r.kind === 'gated').length;
  return (
    <div className="purpose fade-in">
      <div className="pt"><b>{t}</b>{st && <span className={`tag ${TAG[st.state]}`}>{st.state}</span>}</div>
      <dl className="why">
        {st && <><dt>Status</dt><dd>{STATE_DEF[st.state]}</dd></>}
        {st && st.role !== 'present' ? <><dt>Why recommended</dt><dd>{st.why}</dd><dt>Current schema</dt><dd>{st.current}</dd></>
          : st ? <><dt>Current schema</dt><dd>{st.current}</dd></> : <><dt>Relevance</dt><dd>Not recommended for this {pageType.toLowerCase()}. Use only if the page has visible, approved content for it.</dd></>}
        <dt>Search features</dt><dd>{g ? `Google ${g.feature}${g.note ? `. ${g.note}` : ''}` : 'No Google rich result; valid Schema.org vocabulary.'}</dd>
        <dt>Repository rule</dt><dd>{grp ? <>{GUIDANCE[t] ?? 'Listed in the Pharma Schema Repository.'} <span className="muted">({grp[1]})</span></> : <span className="high">Not in the Pharma Schema Repository, so no approved guidance or required properties exist. Use only for visible, approved content.</span>}</dd>
      </dl>
      <div className="meta"><span><b>{filled}/{req.length}</b> required values present</span><span><b>{rows.length - gated}</b> values</span><span><b>{gated}</b> require MLR approval</span><button type="button" className="btn sm ghost" onClick={onClear}>Change type</button></div>
    </div>
  );
}
