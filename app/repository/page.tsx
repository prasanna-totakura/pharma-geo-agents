import { REPO_GROUPS, APPROVAL_TYPES, requiredFor, GATED, GUIDANCE, GOOGLE, RX_PAGE_TYPES, ENUMS } from '@/lib/schema/repository.config';
import { RECOMMEND } from '@/lib/schema/pageTypes';

export default function Repository() {
  return (
    <div className="wrap">
      <div className="ph"><h1>Pharma Schema Repository</h1><p className="muted">The rule source the validator, generator and audit use: in-scope types, required properties, approval-gated properties and Google eligibility. Version 1 follows the four project skills; items marked for review should be checked against the Indegene GEO Accelerator Schema Library.</p></div>
      <div className="stack">
        {REPO_GROUPS.map(([key, title, desc, types]) => (
          <div className="card" key={key}>
            <h2>{title}</h2><p className="small muted">{desc}</p>
            <div className="tw"><table className="small"><thead><tr><th>Type</th><th>Required</th><th>When to use</th><th>Google</th></tr></thead>
              <tbody>{types.map((t) => (
                <tr key={t}><td className="mono"><b>{t}</b>{APPROVAL_TYPES.has(t) && <div><span className="pill high">MLR approval</span></div>}</td>
                  <td>{requiredFor(t).map((p) => <span key={p} className="t">{p}</span>)}</td>
                  <td>{GUIDANCE[t] ?? ''}</td>
                  <td>{GOOGLE[t] ? `${GOOGLE[t].feature}${GOOGLE[t].required.length ? ` (needs ${GOOGLE[t].required.join(', ')})` : ''}` : <span className="muted">No feature</span>}</td></tr>))}</tbody></table></div>
          </div>))}
        <div className="card"><h2>Approval-gated properties</h2><p className="small">Left empty without an approved source; with page evidence they are flagged for MLR review. Never generated from model output.</p>
          <div>{[...GATED].map((p) => <span key={p} className="t">{p}</span>)}</div></div>
        <div className="card"><h2>Prescription-medicine pages</h2><p className="small">Product and Offer markup on these page types is a critical pharma finding and blocks the page:</p>
          <div>{[...RX_PAGE_TYPES].map((p) => <span key={p} className="tag cat" style={{ marginRight: 6 }}>{p}</span>)}</div></div>
        <div className="card"><h2>Recommended types by page type</h2><div className="tw"><table className="small"><thead><tr><th>Page type</th><th>Primary</th><th>Supporting (only with evidence)</th></tr></thead>
          <tbody>{Object.entries(RECOMMEND).map(([pt, r]) => <tr key={pt}><td><b>{pt}</b></td><td>{r.primary.map((t) => <span key={t} className="t">{t}</span>)}</td><td>{r.supporting.map((t) => <span key={t} className="t">{t}</span>)}</td></tr>)}</tbody></table></div></div>
        <div className="card"><h2>Controlled values</h2>{Object.entries(ENUMS).map(([k, v]) => <p key={k} className="small"><b className="mono">{k}</b>: {v.join(', ')}</p>)}</div>
      </div>
    </div>
  );
}
