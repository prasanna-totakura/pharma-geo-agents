'use client';
import { useEffect, useState } from 'react';
import type { Finding, ValidationResult } from '@/lib/schema/types';
import { FindingList, GoogleTable, ScoreCard } from '@/components/Validation';
import { Icon } from '@/components/Icon';

const SAMPLE = JSON.stringify({
  '@context': 'https://schema.org', '@type': 'Drug', name: 'Cardivex',
  description: 'Cardivex treats high blood pressure and is the safest choice for your heart.',
  dosage: 'Take one tablet daily', manufacturer: 'Velora Pharma',
}, null, 2);

type PageOpt = { id: string; url: string; pageType: string };

export function ValidatorClient({ initialText = '', initialPageId = '' }: { initialText?: string; initialPageId?: string }) {
  const [text, setText] = useState(initialText);
  const [pageId, setPageId] = useState(initialPageId);
  const [pages, setPages] = useState<PageOpt[]>([]);
  const [r, setR] = useState<(ValidationResult & { context?: { url: string; pageType: string } | null }) | null>(null);
  const [applied, setApplied] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { fetch('/api/pages').then((x) => x.json()).then((d) => setPages(d.pages ?? [])).catch(() => {}); }, []);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get('page')) setPageId(q.get('page')!);
    const k = q.get('from');
    if (k) { try { const t = sessionStorage.getItem(k); if (t) setText(t); } catch {} }
  }, []);

  async function run(t = text) {
    setBusy(true); setErr('');
    const res = await fetch('/api/validate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: t, pageId: pageId || undefined }) });
    setBusy(false);
    const d = await res.json();
    if (!res.ok) { setErr(d.error ?? 'Validation failed.'); return; }
    setR(d);
  }
  async function fix(f: Finding | null) {
    setBusy(true); setErr('');
    const res = await fetch('/api/validate/fix', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f ? { text, pageId: pageId || undefined, findingId: f.id } : { text, pageId: pageId || undefined, all: true }) });
    setBusy(false);
    const d = await res.json();
    if (!res.ok) { setErr(d.error ?? 'Fix failed.'); return; }
    setText(d.text); setR({ ...d.result, context: r?.context });
    setApplied((a) => [...a, ...d.applied.map((x: { label: string }) => x.label)]);
  }

  const fixable = r?.findings.filter((f) => f.fix && f.severity !== 'info').length ?? 0;
  return (
    <div className="wrap">
      <div className="ph"><h1>Schema Validator</h1><span className="sub">Paste JSON-LD → findings → diagnostic score → safe fixes</span></div>
      <div className="vgrid">
        <div className="stack">
          <div className="card">
            <div className="row" style={{ marginBottom: 10 }}>
              <div>
                <label className="fl" htmlFor="ctx">Page context (optional)</label>
                <select id="ctx" className="i" value={pageId} onChange={(e) => setPageId(e.target.value)}>
                  <option value="">No page: syntax, vocabulary, repository and claims only</option>
                  {pages.map((p) => <option key={p.id} value={p.id}>{p.pageType} · {p.url}</option>)}
                </select>
              </div>
              <button className="btn" onClick={() => { setText(SAMPLE); setR(null); setApplied([]); }}>Load sample (fictional)</button>
            </div>
            <label className="fl" htmlFor="jsonld">JSON-LD or &lt;script type=&quot;application/ld+json&quot;&gt; block</label>
            <textarea id="jsonld" className="i code" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} placeholder='{"@context":"https://schema.org","@type":"Drug",...}' />
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn pri" disabled={busy || !text.trim()} onClick={() => run()}><Icon name="shield" />{busy ? 'Working…' : 'Validate'}</button>
              <button className="btn" disabled={busy || !fixable} onClick={() => fix(null)}><Icon name="wand" />Fix all safe issues{fixable ? ` (${fixable})` : ''}</button>
              <button className="btn" disabled={!text.trim()} onClick={() => navigator.clipboard.writeText(text)}><Icon name="copy" />Copy</button>
            </div>
            {err && <div className="errbox">{err}</div>}
          </div>
        </div>
        <div className="stack">
          {!r && <div className="card"><p className="muted">Paste markup and select <b>Validate</b>. Choose a crawled page to also check content, evidence, off-label statements and Product/Offer on prescription pages.</p></div>}
          {r?.empty && <div className="card"><p className="muted">Nothing to validate.</p></div>}
          {r && !r.empty && (
            <>
              <div className="card">
                <h2>Result</h2>
                {r.context ? <p className="small muted">Context: {r.context.pageType} · <span className="mono">{r.context.url}</span></p> : <p className="small muted">No page context: content and off-label checks need a page.</p>}
                <ScoreCard r={r} />
                {applied.length > 0 && <div className="warnbox"><b>Fixes applied:</b> {applied.join('; ')}. Fixes only remove, link, reformat or copy a page value.</div>}
              </div>
              <div className="card"><h2>Findings</h2><FindingList findings={r.findings} onFix={fix} busy={busy} /></div>
              <div className="card"><h2>Google eligibility</h2><p className="small muted">Reported separately. Never part of the diagnostic score and never blocking.</p><GoogleTable r={r} /></div>
              <div className="note"><b>{r.reviewNote}</b></div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
