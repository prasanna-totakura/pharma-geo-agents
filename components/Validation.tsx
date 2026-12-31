'use client';
import type { Finding, ValidationResult } from '@/lib/schema/types';
import { LAYER_LABEL, SEVERITY_LABEL } from '@/lib/schema/types';
import { Icon } from './Icon';

/** The Blocked gate for a validated block. There is no separate diagnostic score: the only score is schema health. */
export function ScoreCard({ r }: { r: ValidationResult }) {
  const n = (sev: string) => r.findings.filter((f) => f.severity === sev && f.layer !== 'google').length;
  return (
    <div className={`verdict ${r.blocked ? 'bad' : r.broken ? 'bad' : 'good'}`}>
      <b>{r.blocked ? 'Blocked' : r.broken ? 'Invalid' : 'Not blocked'}</b>
      <div>
        {r.blocked
          ? <div className="critical"><strong>Blocked.</strong> A Blocked finding is open (a Not allowed item, a Restricted value without MLR approval, or a failed Block rule); this schema cannot be exported until it is fixed.</div>
          : r.broken ? <div className="critical">The JSON does not parse, so none of it is used.</div>
          : <div className="small">No blocking pharma finding.</div>}
        <div className="small muted">{n('blocked')} blocked · {n('high')} high · {n('medium')} medium · {n('low')} low</div>
      </div>
    </div>
  );
}

export function FindingList({ findings, onFix, busy }: { findings: Finding[]; onFix?: (f: Finding) => void; busy?: boolean }) {
  const scored = findings.filter((f) => f.layer !== 'google');
  if (!scored.length) return <p className="muted">No findings.</p>;
  return (
    <div className="flist">
      {scored.map((f) => (
        <div className="finding" key={f.id} data-rule={f.rule}>
          <span className={`pill ${f.severity}`}>{SEVERITY_LABEL[f.severity]}</span>
          <div className="g">
            <b>{f.message}</b>
            <div>{LAYER_LABEL[f.layer]}{f.path && <> · <span className="path">{f.path}</span></>}</div>
            {f.why && <div>{f.why}</div>}
            {f.fix && onFix && <button className="btn sm" style={{ marginTop: 6 }} disabled={busy} onClick={() => onFix(f)}><Icon name="wand" />{f.fix.label}</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function GoogleTable({ r }: { r: ValidationResult }) {
  const gf = r.findings.filter((f) => f.layer === 'google');
  if (!r.google.length) return <p className="muted small">No types with a Google rich result feature.</p>;
  return (
    <>
      <div className="tw"><table><thead><tr><th>Type</th><th>Google feature</th><th>Eligible</th><th>Note</th></tr></thead><tbody>
        {r.google.map((g, i) => (
          <tr key={i}><td className="mono">{g.type}</td><td>{g.feature}</td>
            <td>{g.ok === null ? <span className="pill n">n/a</span> : g.ok ? <span className="pill ok">Yes</span> : <span className="pill high">Missing {g.missing.join(', ')}</span>}</td>
            <td className="small muted">{g.note}</td></tr>
        ))}
      </tbody></table></div>
      {gf.length > 0 && <p className="small muted" style={{ marginTop: 8 }}>{gf.length} Google eligibility finding(s). These are reported separately and do not change the score.</p>}
    </>
  );
}
