import Link from 'next/link';
import { desc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { auditSummary } from '@/lib/audit/summary';
import { AUDIT_PILL } from '@/lib/ui/status';

export const dynamic = 'force-dynamic';

export default async function Dashboard() {
  const db = await getDb();
  const audits = await db.select().from(schema.audits).orderBy(desc(schema.audits.updatedAt)).limit(8);
  const latest = audits.find((a) => a.status === 'review' || a.status === 'complete') ?? audits[0];
  const s = latest ? await auditSummary(latest.id) : null;
  const sums = await Promise.all(audits.map((a) => auditSummary(a.id)));
  return (
    <div className="wrap">
      <div className="ph"><h1>Dashboard</h1><p className="muted">Schema health, blocked pages and the review queue across your audits.</p></div>
      {!audits.length ? (
        <div className="card empty">No audits yet. <Link href="/audits/new">Start a new audit</Link> or try the <Link href="/validator">Schema Validator</Link>.</div>
      ) : (
        <>
          {s && (
            <>
              <div className="sech"><h2>Latest: <Link href={`/audits/${s.audit.id}`}>{s.audit.name}</Link></h2><span className={`pill ${AUDIT_PILL[s.audit.displayStatus] ?? 'n'}`}>{s.audit.statusLabel}</span></div>
              <div className="kpis dash-kpis">
                <div className="kpi hero"><span className="kl">Schema health</span><b>{s.metrics.health}%</b><span className="ksub">{s.metrics.healthCorrect} correct ÷ {s.metrics.healthExpected} expected properties</span></div>
                <div className={`kpi ${s.metrics.blocked ? 'bad' : ''}`}><span className="kl">Blocked pages</span><b>{s.metrics.blocked}</b><span className="ksub">of {s.metrics.pages} analysed</span></div>
                <div className={`kpi ${s.metrics.bySeverity.critical ? 'bad' : ''}`}><span className="kl">Open critical findings</span><b>{s.metrics.bySeverity.critical}</b><span className="ksub">{s.metrics.undecided} finding(s) without a decision</span></div>
                <div className="kpi"><span className="kl">MLR queue</span><b>{s.metrics.mlrQueue}</b><span className="ksub">Pharma findings awaiting MLR</span></div>
              </div>
            </>
          )}
          <div className="dash-cols">
            <div className="card">
              <div className="sech"><h2>Projects</h2><div className="r"><Link className="btn sm pri" href="/audits/new">New audit</Link></div></div>
              <ul className="plist">{audits.map((a, i) => {
                const x = sums[i];
                return (
                  <li key={a.id} className="prow" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr) minmax(0,1.2fr) auto' }}>
                    <div><b><Link href={`/audits/${a.id}`}>{a.name}</Link></b><small>{a.startUrl}</small></div>
                    <div><span className={`pill ${AUDIT_PILL[x?.audit.displayStatus ?? a.status] ?? 'n'}`}>{x?.audit.statusLabel}</span></div>
                    <div className="small">{x?.metrics.pages ?? 0} page(s) · health {x?.metrics.health ?? 0}%{x?.metrics.blocked ? <> · <span className="critical">{x.metrics.blocked} blocked</span></> : null}</div>
                    <div><Link className="btn sm" href={`/audits/${a.id}`}>Open</Link></div>
                  </li>);
              })}</ul>
            </div>
            <div className="card">
              <h2>Pages needing attention</h2>
              {!s?.pages.length ? <p className="muted">No pages analysed yet.</p> : (
                <ul className="plist">{[...s.pages].sort((p, q) => (q.counts[0] - p.counts[0]) || ((p.score ?? 0) - (q.score ?? 0))).slice(0, 6).map((p) => (
                  <li key={p.id} style={{ padding: '10px 0', borderTop: '1px solid var(--rule)' }}>
                    <b className="small">{p.path}</b> <span className={`pill ${p.statusClass}`}>{p.status}</span>
                    <div className="small muted">{p.pageType} · score {p.score ?? '–'} · health {p.health ? `${p.health.pct}%` : '–'}{p.missing.length ? ` · missing ${p.missing.join(', ')}` : ''}</div>
                  </li>))}</ul>)}
            </div>
          </div>
        </>
      )}
      <p className="small muted" style={{ marginTop: 18 }}>Schema health = correct ÷ expected properties. Diagnostic score = weighted validator buckets. Human review required; nothing is published automatically.</p>
    </div>
  );
}
