'use client';
// Schema Validator (final UI `validator()`): page selector (current project first), current schema loaded and validated
// automatically, validation as you type, verdict with schema health if published, changes vs current schema, diff after
// fixes, Google eligibility, How to implement. The diagnostic score stays separate and labelled.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { Finding, ValidationResult } from '@/lib/schema/types';
import type { Health } from '@/lib/schema/health';
import { FindingList, GoogleTable, ScoreCard } from '@/components/Validation';
import { HowCalculated } from '@/components/HealthBreak';
import { DeltaList } from '@/components/Delta';
import { Icon } from '@/components/Icon';
import { lineDiff, markupDelta } from '@/lib/schema/delta';

const SAMPLE = JSON.stringify({
  '@context': 'https://schema.org', '@type': 'Drug', name: 'Cardivex',
  description: 'Cardivex treats high blood pressure and is the safest choice for your heart.',
  dosage: 'Take one tablet daily', manufacturer: 'Velora Pharma',
}, null, 2);

type PageOpt = { id: string; url: string; pageType: string; auditId: string; auditName: string };
type Result = ValidationResult & { health: Health | null; context?: { url: string; pageType: string } | null };
const pretty = (t: string) => { try { return JSON.stringify(JSON.parse(t), null, 2); } catch { return t; } };
const nrmJ = (t: string) => { try { return JSON.stringify(JSON.parse(t)); } catch { return t.trim(); } };

export function ValidatorClient({ initialText = '', initialPageId = '' }: { initialText?: string; initialPageId?: string }) {
  const [text, setText] = useState(initialText);
  const [pageId, setPageId] = useState(initialPageId);
  const [pages, setPages] = useState<PageOpt[]>([]);
  const [live, setLive] = useState<{ text: string; blocks: number } | null>(null);
  const [r, setR] = useState<Result | null>(null);
  const [before, setBefore] = useState<{ text: string; pct: number | null } | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const [applied, setApplied] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [carried, setCarried] = useState(false);
  const seq = useRef(0);

  const run = useCallback(async (t: string, pid: string) => {
    const my = ++seq.current;
    if (!t.trim()) { setR(null); return null; }
    const res = await fetch('/api/validate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: t, pageId: pid || undefined }) });
    const d = await res.json();
    if (my !== seq.current) return null;
    if (!res.ok) { setErr(d.error ?? 'Validation failed.'); return null; }
    setErr(''); setR(d); return d as Result;
  }, []);

  const loadLive = useCallback(async (pid: string, announce = true) => {
    if (!pid) { setLive(null); return; }
    const res = await fetch(`/api/pages/${pid}`);
    if (!res.ok) { setErr('Page not found.'); return; }
    const { page } = await res.json();
    const blocks = (page.geo?.ldBlocks as number | undefined) ?? (page.existingJsonld ? 1 : 0);
    const t = page.existingJsonld ? pretty(page.existingJsonld) : '';
    setLive({ text: t, blocks }); setText(t); setApplied([]); setShowDiff(false); setCarried(false);
    setNote(announce ? (t ? `Loaded the current schema of ${new URL(page.finalUrl).pathname}${blocks > 1 ? `: ${blocks} JSON-LD blocks combined into one @graph` : ''}.` : 'This page has no JSON-LD in its server HTML. Generate it in the Schema Generator.') : '');
    const d = await run(t, pid);
    setBefore({ text: t, pct: d?.health && d.health.expected ? d.health.pct : null });
  }, [run]);

  useEffect(() => { fetch('/api/pages').then((x) => x.json()).then((d) => setPages(d.pages ?? [])).catch(() => {}); }, []);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const pid = q.get('page') ?? '';
    const k = q.get('from');
    let fromGen = '';
    if (k) { try { fromGen = sessionStorage.getItem(k) ?? ''; } catch {} }
    if (pid) setPageId(pid);
    if (pid && fromGen) {
      // Carried from the generator: compare with the current schema, validate the draft.
      fetch(`/api/pages/${pid}`).then((x) => x.json()).then(({ page }) => {
        const t = page?.existingJsonld ? pretty(page.existingJsonld) : '';
        setLive({ text: t, blocks: page?.geo?.ldBlocks ?? (t ? 1 : 0) });
        setText(fromGen); setCarried(true);
        run(t, pid).then((d) => setBefore({ text: t, pct: d?.health && d.health.expected ? d.health.pct : null })).then(() => run(fromGen, pid));
      });
    } else if (pid) loadLive(pid);
  }, [loadLive, run]);

  // Validation as you type (debounced).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => run(text, pageId), 300);
    return () => clearTimeout(t);
  }, [text, pageId, run]);

  async function fix(f: Finding | null) {
    setBusy(true); setErr('');
    const res = await fetch('/api/validate/fix', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f ? { text, pageId: pageId || undefined, findingId: f.id } : { text, pageId: pageId || undefined, all: true }) });
    setBusy(false);
    const d = await res.json();
    if (!res.ok) { setErr(d.error ?? 'Fix failed.'); return; }
    if (!before) setBefore({ text, pct: r?.health && r.health.expected ? r.health.pct : null });
    setText(d.text); setShowDiff(!f);
    setApplied((a) => [...a, ...d.applied.map((x: { label: string }) => x.label)]);
  }
  function download() {
    const name = `${(r?.context ? new URL(r.context.url).pathname.replace(/\//g, '-').replace(/^-|-$/g, '') : '') || 'markup'}-validated.json`;
    const u = URL.createObjectURL(new Blob([text], { type: 'application/ld+json' }));
    const a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500);
  }

  const cur = pages.find((p) => p.id === pageId);
  const groups = useMemo(() => {
    const by = new Map<string, PageOpt[]>();
    for (const p of pages) by.set(p.auditId, [...(by.get(p.auditId) ?? []), p]);
    const order = [...by.keys()].sort((a, b) => (a === cur?.auditId ? -1 : b === cur?.auditId ? 1 : 0));
    return order.map((k) => ({ id: k, name: by.get(k)![0].auditName, pages: by.get(k)! }));
  }, [pages, cur?.auditId]);

  const cnt = (s: string) => r?.findings.filter((f) => f.severity === s && f.layer !== 'google').length ?? 0;
  const v: [string, string, string] | null = !r || r.empty ? null : r.broken ? ['bad', 'Does not parse', 'Fix the syntax error first.'] : r.blocked ? ['bad', 'Blocked', 'Contains medical or promotional content without approved evidence.']
    : cnt('critical') || cnt('high') ? ['warn', 'Needs fixes', 'Resolve the issues below before implementation.'] : cnt('medium') ? ['warn', 'Valid with warnings', 'Review the warnings below.'] : ['good', 'Ready for review', 'Technically valid. MLR review still applies where required.'];
  const h = r?.health && r.health.expected ? r.health : null;
  const changedFromLive = !!live && !!r?.parsed && nrmJ(live.text) !== nrmJ(text);
  const delta = changedFromLive ? markupDelta(live!.text, text) : null;
  const changed = !!before && before.text !== text;
  const fixable = r?.findings.filter((f) => f.fix && f.severity !== 'info').length ?? 0;

  return (
    <div className="wrap">
      <div className="ph"><h1>Schema Validator</h1><span className="sub">Check JSON-LD against Schema.org, Google eligibility and pharma compliance rules.</span></div>
      {carried && <div className="carry"><Icon name="ok" /><span>Carried from the Schema Generator{delta ? ` · ${delta.length} change${delta.length === 1 ? '' : 's'} vs current schema` : ''}.</span>{pageId && <Link className="btn sm" href={`/generator?page=${pageId}`}>Back to generator</Link>}</div>}
      <div className="card">
        <div className="row" style={{ alignItems: 'end' }}>
          <label className="fl" style={{ flex: '2 1 320px' }} htmlFor="ctx">Page URL
            <select id="ctx" className="i" value={pageId} onChange={(e) => { setPageId(e.target.value); setBefore(null); if (e.target.value) loadLive(e.target.value); else { setLive(null); setNote(''); } }}>
              <option value="">No page: syntax, vocabulary, repository and claims only</option>
              {groups.map((g) => <optgroup key={g.id} label={`${g.id === cur?.auditId ? 'Current project: ' : ''}${g.name}`}>{g.pages.map((p) => <option key={p.id} value={p.id}>{new URL(p.url).pathname} · {p.pageType}</option>)}</optgroup>)}
            </select></label>
          <button className="btn" disabled={!pageId} onClick={() => loadLive(pageId)}>Load current schema</button>
          {pageId ? <Link className="btn" href={`/generator?page=${pageId}`}>Open in generator</Link> : <button className="btn" disabled>Open in generator</button>}
          <button className="btn ghost" onClick={() => { setText(SAMPLE); setApplied([]); setBefore(null); setCarried(false); }}>Load sample (fictional)</button>
        </div>
        {note && <p className="small muted" style={{ margin: '8px 0 0' }}>{note}</p>}
      </div>
      <div className="vgrid" style={{ marginTop: 16 }}>
        <div className="stack">
          <div className="card">
            <label className="fl" htmlFor="jsonld">JSON-LD or &lt;script type=&quot;application/ld+json&quot;&gt; block</label>
            <textarea id="jsonld" className="i code" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} placeholder='{"@context":"https://schema.org","@type":"Drug",...}' />
            <p className="small muted" style={{ marginTop: 8 }}>{pageId ? 'Checked against the visible content of the selected page. ' : ''}Validation runs as you type.</p>
            {err && <div className="errbox">{err}</div>}
          </div>
        </div>
        <div className="stack">
          {!r && <div className="card"><p className="muted">{pageId && live && !live.text ? 'This page has no schema. Paste JSON-LD or generate it in the Schema Generator.' : 'Choose a page to load its current schema, or paste JSON-LD.'}</p></div>}
          {r?.empty && <div className="card"><p className="muted">Nothing to validate.</p></div>}
          {r && !r.empty && v && (
            <>
              <div className="card">
                <div className={`verdict ${v[0]}`} data-testid="verdict">
                  <b>{h ? `${h.pct}%` : '–'}</b>
                  <div><h3>{v[1]}</h3><div className="small muted">{v[2]}</div>
                    <div className="small" style={{ marginTop: 3 }}>{h ? <>Schema health if published: {h.correct} of {h.expected} expected properties correct · <HowCalculated page={h} path={r.context ? new URL(r.context.url).pathname : undefined} /></> : r.context ? 'Schema health not measured: nothing on the page evidences a recommended property.' : 'Choose a page to see schema health.'}</div></div>
                </div>
                {r.types.length > 0 && <p className="small muted">Types found: {[...new Set(r.types)].filter((t) => !['ListItem', 'Question', 'Answer'].includes(t)).map((t) => <span key={t} className="t">{t}</span>)}</p>}
                {changedFromLive && <details className="delta" open><summary>Changes vs current schema ({delta ? delta.length : 'all new'})</summary><DeltaList d={delta} /></details>}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0 10px' }}>
                  {fixable > 0 && <button className="btn sm pri" disabled={busy} onClick={() => fix(null)}><Icon name="wand" />Apply all safe fixes ({fixable})</button>}
                  <button className="btn sm" onClick={() => navigator.clipboard.writeText(text)}><Icon name="copy" />Copy</button>
                  <button className="btn sm" onClick={download}><Icon name="dl" />Export JSON-LD</button>
                  {changed && <button className="btn sm ghost" onClick={() => setShowDiff(!showDiff)}>{showDiff ? 'Hide' : 'Show'} changes</button>}
                </div>
                {changed && showDiff && <div className="diff" style={{ marginBottom: 12 }}>{lineDiff(before!.text, text).map(([k, l], i) => <div key={i} className={k}>{k === 'a' ? '+ ' : k === 'r' ? '- ' : '  '}{l}</div>)}</div>}
                {changed && before?.pct != null && h && <p className="small muted">Schema health before your changes: {before.pct}% → now {h.pct}%</p>}
                {applied.length > 0 && <div className="warnbox"><b>Fixes applied:</b> {applied.join('; ')}. Fixes only remove, link, reformat or copy a page value.</div>}
                <details className="more"><summary>Diagnostic score {r.score} (separate from schema health)</summary><ScoreCard r={r} /></details>
              </div>
              <div className="card"><h2>Findings</h2><FindingList findings={r.findings.filter((f) => f.severity !== 'info' || f.layer === 'pharma')} onFix={fix} busy={busy} /></div>
              <div className="card"><h2>Google eligibility</h2><p className="small muted">Reported separately. Never part of the diagnostic score and never blocking.</p><GoogleTable r={r} /></div>
              <div className="card"><details className="more" style={{ marginTop: 0 }}><summary>How to implement</summary><ul className="small" style={{ paddingLeft: 18, marginTop: 8 }}>
                <li>Put the JSON-LD in one <code>&lt;script type=&quot;application/ld+json&quot;&gt;</code> tag, rendered in the server HTML (not injected later by a tag manager).</li>
                <li>Keep one Organization and one Drug entity with stable <code>@id</code>s and reference them by <code>@id</code> from every page.</li>
                <li>Remove older blocks that describe the same entities.</li>
                <li>Human review required: get MLR approval wherever gated or approval-type content is present. Nothing is published automatically.</li></ul></details></div>
              <div className="note"><b>{r.reviewNote}</b></div>
            </>)}
        </div>
      </div>
    </div>
  );
}
