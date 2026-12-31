import Link from 'next/link';
import { auditSummary } from '@/lib/audit/summary';
import { latestAudit, listAudits, type AuditRow } from '@/lib/audit/list';
import { AUDIT_PILL } from '@/lib/ui/status';
import { HowCalculated } from '@/components/HealthBreak';
import { HowCard } from '@/components/ClickCard';
import { TIER_LABEL } from '@/lib/schema/health';

export const dynamic = 'force-dynamic';

const fmtD = (s: string) => new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const why = (a: AuditRow) =>
  a.status === 'review' ? `${a.undecided} finding(s) awaiting a decision${a.mlr ? `, ${a.mlr} need MLR approval` : ''}`
  : a.status === 'queued' ? 'Setup not complete. Audit has not started'
  : a.status === 'failed' ? 'No pages could be analysed. Open the audit for the reason'
  : a.status === 'paused' ? `Paused after ${a.pages} page(s)`
  : `Running · ${a.pages} page(s) analysed`;
const act = (a: AuditRow) => (a.status === 'review' ? 'Review findings' : a.status === 'queued' ? 'Continue setup' : a.status === 'paused' ? 'Resume' : a.status === 'failed' ? 'See why' : 'Open');

function Meter({ v }: { v: number }) {
  const c = v >= 80 ? 'var(--ok)' : v >= 50 ? 'var(--med)' : 'var(--crit)';
  return <span className="meter"><i><u style={{ width: `${v}%`, background: c }} /></i><b>{v}%</b></span>;
}

export default async function Dashboard() {
  const rows = await listAudits();
  const latest = latestAudit(rows);
  const s = latest ? await auditSummary(latest.id) : null;
  const active = rows.filter((a) => a.status !== 'complete').slice(0, 5);
  const pend = rows.filter((a) => a.status === 'review').reduce((n, a) => n + a.undecided, 0);
  const reviewing = rows.filter((a) => a.status === 'review');
  const mlr = rows.filter((a) => a.status === 'review').reduce((n, a) => n + a.mlr, 0);
  const trend = latest ? rows.filter((a) => a.status === 'complete' && a.host === latest.host && a.health != null).reverse() : [];
  const m = s?.metrics;
  return (
    <div className="wrap hub">
      <div className="hub-head"><div><h1>Dashboard</h1><p className="muted">Structured data health for your brand domains, based on the latest completed audit.</p></div>
        <div className="hub-acts"><Link className="btn" href="/audits">View all projects</Link><Link className="btn pri" href="/audits/new">+ New audit</Link></div></div>
      {!rows.length && <div className="card empty">No audits yet. <Link href="/audits/new">Start a new audit</Link> or try the <Link href="/validator">Schema Validator</Link>.</div>}
      {rows.length > 0 && !s && <p className="small muted srcline">No audit has analysed any pages yet, so there is nothing to summarise. Failed audits are not used as a source.</p>}
      {s && m && latest && (
        <>
          <p className="small muted srcline">Source: <Link href={`/audits/${s.audit.id}`}>{s.audit.name}</Link> · {latest.host} · {latest.status === 'complete' ? 'completed' : 'in review'} {fmtD(latest.updatedAt)} · {m.pages} page(s) analysed</p>
          <div className="kpis dash-kpis">
            <HowCard className="kpi hero"><span className="kl">Schema health</span><b>{m.health == null ? '–' : `${m.health}%`}</b>
              <span className="ksub">{m.health == null ? 'Not measured: no item expected' : <>{(m.healthTiers ?? []).map((t) => `${TIER_LABEL[t.tier]} ${t.score == null ? '–' : `${Math.round(t.score * 100)}%`}`).join(' · ')}</>}</span>
              <span className={`ksub ${m.healthBlocked ? 'critical' : ''}`}><strong>Blocked items: {m.healthBlocked ?? 0}</strong> (not part of the score)</span>
              {m.health != null && <HowCalculated site={s.site} pages={s.pages.map((p) => ({ id: p.id, path: p.path, pageType: p.pageType, health: p.health }))} />}</HowCard>
            <Link href={`/audits/${s.audit.id}?tab=findings&sev=blocked`} className={`kpi kclick ${m.bySeverity.blocked ? 'bad' : ''}`}><span className="kl">Blocked findings</span><b>{m.bySeverity.blocked}</b><span className="ksub">{m.bySeverity.high} high · {m.bySeverity.medium} medium · {m.blocked} blocked page(s)</span><span className="kgo">See blocked findings →</span></Link>
            <Link href={`/audits/${s.audit.id}?show=coverage`} className="kpi kclick"><span className="kl">Coverage of key schema types</span><b>{m.keyTypeCoverage == null ? '–' : `${m.keyTypeCoverage}%`}</b><span className="ksub">Recommended primary types present in the schema</span><span className="kgo">See types per page →</span></Link>
            <Link href={reviewing.length === 1 ? `/audits/${reviewing[0].id}?tab=findings` : '/audits'} className="kpi kclick"><span className="kl">Decisions pending ({mlr} MLR)</span><b>{pend}</b><span className="ksub">Across audits in review</span><span className="kgo">{reviewing.length === 1 ? 'Review findings →' : 'See audits in review →'}</span></Link>
          </div>
        </>
      )}
      {rows.length > 0 && (
        <div className="dash-cols">
          <section className="card">
            <div className="sech"><h2>Needs attention</h2><Link className="r small" href="/audits">All projects ({rows.length})</Link></div>
            {!active.length ? <p className="empty">Nothing needs your attention.</p> : (
              <ul className="plist">{active.map((a) => (
                <li key={a.id} className="prow" style={{ gridTemplateColumns: 'minmax(0,2fr) auto auto' }}>
                  <div><b>{a.name}</b><small>{why(a)}</small></div>
                  <div><span className={`pill ${AUDIT_PILL[a.status] ?? 'n'}`}>{a.statusLabel}</span></div>
                  <Link className="btn sm" href={`/audits/${a.id}`}>{act(a)}</Link>
                </li>))}</ul>)}
          </section>
          <section className="card">
            <div className="sech"><h2>Health trend</h2></div>
            <p className="small muted" style={{ marginTop: -6 }}>Completed audits · {latest?.host ?? '–'}</p>
            {!trend.length ? <p className="muted small">No completed audits for this domain yet.</p> : trend.map((a, i) => {
              const p = trend[i - 1], d = p ? a.health! - p.health! : null;
              return <div className="trow" key={a.id}><span>{fmtD(a.updatedAt)}</span><Meter v={a.health!} /><span className={`small ${d && d > 0 ? 'ok' : d && d < 0 ? 'critical' : 'muted'}`} style={{ textAlign: 'right' }}>{d == null ? '' : `${d > 0 ? '+' : ''}${d}`}</span></div>;
            })}
            {trend.length > 1 && <p className="small muted" style={{ marginTop: 10 }}>Blocked findings: {trend[0].blocked} → {trend[trend.length - 1].blocked} since {fmtD(trend[0].updatedAt)}.</p>}
          </section>
        </div>
      )}
      <p className="small muted" style={{ marginTop: 18 }}>Schema health = Σ tier score × weight (Must-have 60, Should-have 30, Optional 10); the website score is the average of the page scores. Blocked items are shown next to the score, not in it. Human review required; nothing is published automatically.</p>
    </div>
  );
}
