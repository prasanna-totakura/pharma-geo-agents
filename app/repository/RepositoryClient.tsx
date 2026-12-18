'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { REPO_GROUPS, APPROVAL_TYPES, requiredFor, fieldsFor, isGatedField, GUIDANCE, GOOGLE } from '@/lib/schema/repository.config';
import { RECOMMEND } from '@/lib/schema/pageTypes';

type Item = { t: string; group: string; groupKey: string; req: string[]; rec: string[]; gated: string[]; usedOn: string[] };

export function RepositoryClient() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [req, setReq] = useState('all');
  const items: Item[] = useMemo(() => REPO_GROUPS.flatMap(([key, title, , types]) => types.map((t) => {
    const r = [...requiredFor(t)];
    const fs = fieldsFor(t).map((x) => x.prop);
    const gated = fs.filter((p) => isGatedField(t, p));
    return { t, group: title, groupKey: key, req: r, rec: fs.filter((p) => !r.includes(p) && !gated.includes(p)), gated,
      usedOn: Object.entries(RECOMMEND).filter(([, v]) => v.primary.includes(t) || v.supporting.includes(t)).map(([pt]) => pt) };
  })), []);
  const qq = q.trim().toLowerCase();
  const shown = items.filter((i) => (cat === 'all' || i.groupKey === cat)
    && (req === 'all' || (req === 'approval' ? APPROVAL_TYPES.has(i.t) || i.gated.length > 0 : req === 'google' ? !!GOOGLE[i.t] : true))
    && (!qq || `${i.t} ${i.group} ${GUIDANCE[i.t] ?? ''} ${[...i.req, ...i.rec, ...i.gated].join(' ')}`.toLowerCase().includes(qq)));
  return (
    <>
      <div className="repo-filters">
        <label className="fl">Search<input type="search" className="i" placeholder="Type or property, e.g. Drug, identifier, FAQ" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label className="fl">Category<select className="i" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All categories</option>{REPO_GROUPS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="fl">Show<select className="i" value={req} onChange={(e) => setReq(e.target.value)}><option value="all">All types</option><option value="approval">Needs MLR approval</option><option value="google">Google search feature</option></select></label>
      </div>
      <p className="small muted repo-status" aria-live="polite">{shown.length} of {items.length} types</p>
      {!shown.length && <div className="empty">No types match these filters.</div>}
      {REPO_GROUPS.filter(([k]) => shown.some((i) => i.groupKey === k)).map(([k, title, desc]) => (
        <section className="card repo-group" key={k}>
          <h2>{title}</h2><p className="small muted intro">{desc}</p>
          <div className="repo-type-grid">{shown.filter((i) => i.groupKey === k).map((i) => (
            <details className="repo-item" key={i.t} open={!!qq && i.t.toLowerCase() === qq}>
              <summary><code>{i.t}</code>
                <span className="tag cat">{i.req.length} required</span>
                {i.rec.length > 0 && <span className="tag rec">{i.rec.length} recommended</span>}
                {(APPROVAL_TYPES.has(i.t) || i.gated.length > 0) && <span className="tag fix">Approval</span>}
              </summary>
              <div className="repo-info">
                <p className="small">{GUIDANCE[i.t] ?? 'Use only for visible, approved content on the page.'}</p>
                <dl className="repo-props">
                  <dt>Required</dt><dd>{i.req.map((p) => <span key={p} className="t">{p}</span>)}</dd>
                  {i.rec.length > 0 && <><dt>Recommended</dt><dd>{i.rec.map((p) => <span key={p} className="t">{p}</span>)}</dd></>}
                  {i.gated.length > 0 && <><dt>Needs MLR approval</dt><dd>{i.gated.map((p) => <span key={p} className="t">{p}</span>)}<div className="small muted">Left empty without an approved source; never generated from model output.</div></dd></>}
                  <dt>Search features</dt><dd>{GOOGLE[i.t] ? `Google ${GOOGLE[i.t].feature}${GOOGLE[i.t].required.length ? ` (needs ${GOOGLE[i.t].required.join(', ')})` : ''}` : 'No Google rich result; valid Schema.org vocabulary.'}</dd>
                  <dt>Recommended on</dt><dd>{i.usedOn.length ? i.usedOn.join(', ') : 'Only when the page shows the content'}</dd>
                </dl>
                <Link className="btn sm" href={`/generator?type=${encodeURIComponent(i.t)}`}>Open example in Schema Generator</Link>
              </div>
            </details>))}</div>
        </section>))}
    </>
  );
}
