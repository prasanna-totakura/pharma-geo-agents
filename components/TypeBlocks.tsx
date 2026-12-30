'use client';
// The draft split by schema type: each item on its own, with its status and its own Copy button.
// Publishing the whole @graph in one script is still recommended: the items link to each other by @id.
import { useState } from 'react';
import type { TypeState } from '@/lib/schema/coverage';

const PILL: Record<string, string> = {
  'Missing · recommended': 'high', 'Missing · needs MLR approval': 'high', 'Present · needs correction': 'medium', 'Present · valid': 'ok', 'Present · not recommended': 'n',
};
const SHORT: Record<string, string> = {
  'Missing · recommended': 'Missing – add it', 'Missing · needs MLR approval': 'Missing – needs MLR approval', 'Present · needs correction': 'In current schema – needs correction',
  'Present · valid': 'In current schema – valid', 'Present · not recommended': 'In current schema – not recommended',
};

export function TypeBlocks({ json, states }: { json: string; states: TypeState[] }) {
  const [open, setOpen] = useState<string | null>(null);
  let graph: Record<string, unknown>[] = [];
  try { const o = JSON.parse(json); graph = Array.isArray(o['@graph']) ? o['@graph'] : [o]; } catch { return null; }
  const stateOf = (t: string) => states.find((s) => s.type === t)?.state;
  const items = graph.map((n, i) => {
    const t = ([] as unknown[]).concat(n['@type'] ?? 'Item').join(', ');
    const block = JSON.stringify({ '@context': 'https://schema.org', ...n }, null, 2);
    return { key: `${t}-${i}`, t, st: stateOf(t.split(', ')[0]) ?? 'New', block };
  });
  const order = (s: string) => (s.startsWith('Missing') ? 0 : s.includes('correction') ? 1 : s === 'New' ? 2 : 3);
  items.sort((a, b) => order(a.st) - order(b.st));
  return (
    <div className="typeblocks">
      <h3>By schema type ({items.length})</h3>
      <p className="small muted">Missing and incorrect types first. Copy one type if you add schema step by step. Publishing the full JSON-LD above in one script is best, because the items link to each other by @id.</p>
      {items.map((x) => (
        <div key={x.key} className="tb">
          <div className="tbh">
            <b className="mono">{x.t}</b>
            <span className={`pill ${PILL[x.st] ?? 'n'}`}>{SHORT[x.st] ?? 'New in this draft'}</span>
            <span className="grow" />
            <button type="button" className="lnk" onClick={() => setOpen(open === x.key ? null : x.key)}>{open === x.key ? 'Hide' : 'Show'} JSON-LD</button>
            <button type="button" className="btn sm" onClick={() => navigator.clipboard.writeText(x.block)}>Copy</button>
          </div>
          {open === x.key && <pre className="code" style={{ padding: 10, maxHeight: 320, overflow: 'auto', margin: '8px 0 0' }}>{x.block}</pre>}
        </div>))}
    </div>
  );
}
