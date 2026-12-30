import Link from 'next/link';
import { notFound } from 'next/navigation';
import { auditSummary } from '@/lib/audit/summary';
import { drafts } from '@/lib/audit/export';
import { REVIEW_NOTE } from '@/lib/schema/validator';
import { LAYER_LABEL, SEVERITY_LABEL, type Layer, type Severity } from '@/lib/schema/types';
import { PrintButton } from './PrintButton';

export const dynamic = 'force-dynamic';

export default async function Report({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await auditSummary(id);
  if (!s) notFound();
  const d = await drafts(id);
  const m = s.metrics;
  const top = s.findings.filter((f) => f.severity === 'critical' || f.severity === 'high').filter((f) => !['resolved', 'accepted', 'mlr_approved'].includes(f.state));
  return (
    <div className="wrap report">
      <div className="ph noprint"><div className="crumb"><Link href={`/audits/${id}`}>← Back to audit</Link></div></div>
      <div className="sech"><h1>Structured data audit report</h1><div className="r noprint"><PrintButton /><a className="btn sm" href={`/api/audits/${id}/export?format=xlsx`}>Excel</a><a className="btn sm" href={`/api/audits/${id}/export?format=jsonld`}>JSON-LD</a></div></div>
      <p><b>{s.audit.name}</b> · {s.audit.startUrl} · {s.audit.statusLabel} · {new Date().toLocaleDateString()}</p>
      <div className="warnbox"><b>Draft for review.</b> {REVIEW_NOTE}</div>

      <h2 className="sec">Summary</h2>
      <div className="kpis">
        <div className="kpi"><span className="kl">Schema health</span><b>{m.health == null ? '–' : `${m.health}%`}</b><span className="ksub">{m.healthTiers.map((t) => `${t.tier === 'must' ? 'Must-have' : t.tier === 'should' ? 'Should-have' : 'Optional'} ${t.score == null ? '–' : `${Math.round(t.score * 100)}%`}`).join(' · ')} · Blocked {m.healthBlocked}</span></div>
        <div className="kpi"><span className="kl">Key-type coverage</span><b>{m.keyTypeCoverage}%</b></div>
        <div className={`kpi ${m.blocked ? 'bad' : ''}`}><span className="kl">Blocked pages</span><b>{m.blocked}</b><span className="ksub">of {m.pages}</span></div>
        <div className={`kpi ${m.bySeverity.critical ? 'bad' : ''}`}><span className="kl">Critical / high</span><b>{m.bySeverity.critical} / {m.bySeverity.high}</b></div>
        <div className="kpi"><span className="kl">GEO readiness</span><b>{m.geo == null ? '–' : `${m.geo}%`}</b></div>
      </div>
      <p className="small muted">Schema health = Σ tier score × weight: Must-have 60, Should-have 30, Optional 10 (from config/rules.json). Tier score = correct ÷ expected items in that tier; a tier with nothing expected drops out and its weight is shared by the others. The website score is the average of the page scores. Blocked items (Not allowed present, Restricted without MLR approval) are a gate shown next to the score, not part of it. Google rich-result eligibility is reported separately and is not scored.</p>

      <h2 className="sec">Pages</h2>
      <div className="tw"><table className="small"><thead><tr><th>Page</th><th>Type</th><th>Status</th><th className="num">Health</th><th className="num">Blocked</th><th>Missing types</th></tr></thead>
        <tbody>{s.pages.map((p) => <tr key={p.id}><td>{p.url}</td><td>{p.pageType}</td><td><span className={`pill ${p.statusClass}`}>{p.status}</span></td><td className="num">{p.health ? `${p.health.pct}%` : '–'}</td><td className="num">{p.health ? p.health.blocked + p.health.needsApproval : '–'}</td><td>{p.missing.join(', ') || '—'}</td></tr>)}</tbody></table></div>

      <h2 className="sec">Priority findings</h2>
      {!top.length ? <p className="muted">No open critical or high findings.</p> : <div className="tw"><table className="small"><thead><tr><th>Severity</th><th>Page</th><th>Finding</th><th>Why</th></tr></thead>
        <tbody>{top.map((f) => <tr key={f.id}><td><span className={`pill ${f.severity}`}>{SEVERITY_LABEL[f.severity as Severity]}</span><div className="muted">{LAYER_LABEL[f.layer as Layer]}</div></td><td>{s.pages.find((p) => p.id === f.pageId)?.path}</td><td>{f.message}</td><td>{f.why}</td></tr>)}</tbody></table></div>}

      <h2 className="sec">MLR review queue</h2>
      {!s.pages.some((p) => p.gated.length) ? <p className="muted">No approval-gated values found on the pages.</p> : <div className="tw"><table className="small"><thead><tr><th>Page</th><th>Property</th><th>Value on the page</th><th>Source section</th><th>Status</th></tr></thead>
        <tbody>{s.pages.flatMap((p) => p.gated.map((g) => <tr key={p.id + g.key}><td>{p.path}</td><td className="mono">{g.key}</td><td>{g.value}</td><td>{g.section ?? '—'}</td><td>{g.source === 'approved' ? 'MLR approved' : 'Approval required'}</td></tr>))}</tbody></table></div>}

      <h2 className="sec">GEO readiness</h2>
      <div className="tw"><table className="small"><tbody>{s.geo.map((g) => <tr key={g.key}><td><b>{g.key}</b></td><td>{g.state === 'pass' ? 'Pass' : g.state === 'warn' ? 'Check' : g.state === 'na' ? 'N/A' : 'Fail'}</td><td>{g.detail}</td></tr>)}</tbody></table></div>

      <h2 className="sec">Recommended JSON-LD (drafts)</h2>
      <p className="small muted">Evidence-only drafts: every value comes from the page or the approved profile. Gated medical values are left out until MLR approval. Not published.</p>
      {d.map((x) => (
        <div key={x.pageId} className="card" style={{ marginBottom: 12, breakInside: 'avoid' }}>
          <b>{x.url}</b> <span className="small muted">· {x.source} · schema health {x.score == null ? '–' : `${x.score}%`}{x.blocked ? ' · BLOCKED' : ''}{x.gatedAwaitingApproval.length ? ` · awaiting MLR: ${x.gatedAwaitingApproval.join(', ')}` : ''}</span>
          <pre className="code" style={{ padding: 10, whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 11.5 }}>{x.jsonld}</pre>
        </div>))}
      <p className="small"><b>{REVIEW_NOTE}</b></p>
    </div>
  );
}
