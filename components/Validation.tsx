'use client';
import type { Finding, ValidationResult } from '@/lib/schema/types';
import { LAYER_LABEL, SEVERITY_LABEL } from '@/lib/schema/types';
import { BUCKET_LABEL, BUCKET_WEIGHT } from '@/lib/schema/score';
import { Icon } from './Icon';

export function ScoreCard({ r }: { r: ValidationResult }) {
  const cls = r.blocked ? 'bad' : r.score >= 85 ? 'good' : r.score >= 60 ? 'warn' : 'bad';
  return (
    <div>
      <div className={`verdict ${cls}`}>
        <b>{r.score}</b>
        <div>
          <div><strong>Diagnostic score</strong> <span className="muted small">(weighted buckets, internal diagnostic; not schema health and not a search score)</span></div>
          {r.blocked
            ? <div className="critical"><strong>Blocked – medical conflict.</strong> A critical pharma finding is open; the markup cannot be implementation-ready until it is removed.</div>
            : <div className="small">Not blocked: no open critical pharma finding.</div>}
        </div>
      </div>
      <div className="bk">
        {(Object.keys(BUCKET_WEIGHT) as (keyof typeof BUCKET_WEIGHT)[]).map((b) => (
          <div key={b}><b>{r.buckets[b]}</b>{BUCKET_LABEL[b]} · {Math.round(BUCKET_WEIGHT[b] * 100)}%</div>
        ))}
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
      {gf.length > 0 && <p className="small muted" style={{ marginTop: 8 }}>{gf.length} Google eligibility finding(s). These are reported separately and do not change the diagnostic score.</p>}
    </>
  );
}
