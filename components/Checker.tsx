// Checker result for one draft (Part E): the five checks, export verdict, removals, who must act, audit trail.
import type { CheckResult, Removed } from '@/lib/schema/checker';
import { STEP_LABEL, STEPS } from '@/lib/schema/checker';
import { OWNER_LABEL } from '@/lib/schema/severity';
import { SEVERITY_LABEL } from '@/lib/schema/types';

export type Checked = { exportable: boolean; steps: CheckResult['steps']; issues: CheckResult['issues']; trail: CheckResult['trail']; removed: Removed[] };

export function CheckerCard({ c }: { c: Checked }) {
  const blocked = c.issues.filter((i) => i.level === 'blocked');
  return (
    <div className="checker">
      <h3>Checker (independent of the generator)</h3>
      <div className={c.exportable ? 'ok' : 'critical'} style={{ margin: '6px 0' }}>
        <strong>{c.exportable ? 'Passed – exportable as a draft.' : 'Not exportable.'}</strong>{' '}
        {c.exportable ? 'Human review is still required before anything is published.' : `${blocked.length} Blocked item(s) remain. Nothing is exported until the checker passes.`}
      </div>
      <div className="steps">{STEPS.map((s) => <span key={s} className={`pill ${c.steps[s] === 'pass' ? 'ok' : 'critical'}`}>{STEP_LABEL[s]}: {c.steps[s] === 'pass' ? 'pass' : 'fail'}</span>)}</div>
      {c.removed.length > 0 && <><p className="small" style={{ marginTop: 10 }}><b>Removed by the checker</b> (auto-fixes only remove):</p>
        <ul className="small">{c.removed.map((r, i) => <li key={i}><span className="mono">{r.path}</span> – {r.reason}{r.owner === 'mlr' ? ' Held for MLR approval.' : ''}</li>)}</ul></>}
      {c.issues.length > 0 && <table className="tbl small" style={{ marginTop: 10 }}><thead><tr><th>Severity</th><th>Check</th><th>Finding</th><th>Who must act</th></tr></thead>
        <tbody>{c.issues.map((i, k) => <tr key={k}><td><span className={`pill ${i.level}`}>{SEVERITY_LABEL[i.level]}</span></td><td>{STEP_LABEL[i.step]}</td><td>{i.message}<div className="muted">{i.reason}</div></td><td>{OWNER_LABEL[i.owner]}</td></tr>)}</tbody></table>}
      <details style={{ marginTop: 10 }}><summary style={{ cursor: 'pointer', fontWeight: 600 }}>Audit trail ({c.trail.length} values)</summary>
        <table className="tbl small"><thead><tr><th>Item</th><th>Value</th><th>Source text</th><th>Rule</th><th>Checker</th><th>Approval</th></tr></thead>
          <tbody>{c.trail.map((t, k) => <tr key={k}><td className="mono">{t.item}</td><td>{t.value}</td><td>{t.sourceText}{t.selector && <div className="muted mono">{t.selector}</div>}</td><td>{t.rule}</td><td>{t.checker}</td><td>{t.approval}</td></tr>)}</tbody></table>
        <p className="small muted">Page: {c.trail[0]?.pageUrl ?? '–'}</p>
      </details>
    </div>
  );
}
