import { GATED, RX_PAGE_TYPES, ENUMS, LIBRARY_RULES } from '@/lib/schema/repository.config';
import { RepositoryClient } from './RepositoryClient';
import { RECOMMEND } from '@/lib/schema/pageTypes';

export default function Repository() {
  return (
    <div className="wrap hub repo">
      <div className="hub-head"><div><h1>Pharma Schema Repository</h1><p className="muted">Which Schema.org types are in scope for pharma pages, their required, recommended and approval-gated properties, and Google search features. The validator, generator and audits all use these rules.</p></div></div>
      <p className="small muted">Rule source: the Pharma &amp; Medical Schema Library (docs/pharma-medical-schema-library.md): Part 21 page-type mapping, Part 1.2 guardrails and Part 4.4 rule library.</p>
      <RepositoryClient />
      <details className="card" style={{ marginTop: 16 }}><summary style={{ cursor: 'pointer', fontWeight: 600 }}>Rules that apply across types</summary>
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="card"><h2>Approval-gated properties</h2><p className="small">Left empty without an approved source; with page evidence they are flagged for MLR review. Never generated from model output.</p>
          <div>{[...GATED].map((p) => <span key={p} className="t">{p}</span>)}</div></div>
        <div className="card"><h2>Prescription-medicine pages</h2><p className="small">Product and Offer markup on these page types is a critical pharma finding and blocks the page:</p>
          <div>{[...RX_PAGE_TYPES].map((p) => <span key={p} className="tag cat" style={{ marginRight: 6 }}>{p}</span>)}</div></div>
        <div className="card"><h2>Library rules checked by the validator</h2><div className="tw"><table className="small"><thead><tr><th>Library rule</th><th>Check</th><th>Severity here</th></tr></thead>
          <tbody>{LIBRARY_RULES.map(([ref, rule, check, sev]) => <tr key={rule}><td><b>{ref}</b><div className="mono muted">{rule}</div></td><td>{check}</td><td>{sev}</td></tr>)}</tbody></table></div></div>
        <div className="card"><h2>Recommended types by page type (library Part 21)</h2><div className="tw"><table className="small"><thead><tr><th>Page type</th><th>Primary</th><th>Supporting (only with evidence)</th></tr></thead>
          <tbody>{Object.entries(RECOMMEND).map(([pt, r]) => <tr key={pt}><td><b>{pt}</b></td><td>{r.primary.map((t) => <span key={t} className="t">{t}</span>)}</td><td>{r.supporting.map((t) => <span key={t} className="t">{t}</span>)}</td></tr>)}</tbody></table></div></div>
        <div className="card"><h2>Controlled values</h2>{Object.entries(ENUMS).map(([k, v]) => <p key={k} className="small"><b className="mono">{k}</b>: {v.join(', ')}</p>)}</div>
      </div></details>
    </div>
  );
}
