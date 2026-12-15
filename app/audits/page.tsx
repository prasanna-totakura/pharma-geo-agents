'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type Row = { id: string; name: string; startUrl: string; mode: string; pageLimit: number; updatedAt: string; status: string; statusLabel: string; pages: number; critical: number };
import { AUDIT_PILL as STATUS_PILL } from '@/lib/ui/status';

export default function Audits() {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => { fetch('/api/audits').then((r) => r.json()).then((j) => setRows(j.audits ?? [])); }, []);
  return (
    <div className="wrap">
      <div className="ph"><h1>Projects</h1><p className="muted">Every audit is kept with its pages, findings and decisions. Paused audits resume where they stopped.</p></div>
      <div className="sech"><div className="r"><Link className="btn pri" href="/audits/new">New audit</Link></div></div>
      {!rows ? <p className="muted">Loading…</p> : !rows.length ? <div className="empty">No audits yet. <Link href="/audits/new">Start one</Link>.</div> : (
        <div className="card tw"><table>
          <thead><tr><th>Audit</th><th>Scope</th><th>Status</th><th className="num">Pages</th><th className="num">Critical</th><th>Updated</th></tr></thead>
          <tbody>{rows.map((a) => (
            <tr key={a.id}><td><Link href={`/audits/${a.id}`}><b>{a.name}</b></Link><div className="muted small">{a.startUrl}</div></td>
              <td>{a.mode === 'single' ? 'Single page' : a.mode === 'list' ? 'URL list' : `Domain · ≤${a.pageLimit}`}</td>
              <td><span className={`pill ${STATUS_PILL[a.status] ?? 'n'}`}>{a.statusLabel}</span></td>
              <td className="num">{a.pages}</td><td className="num">{a.critical || '–'}</td>
              <td className="small muted">{new Date(a.updatedAt).toLocaleString()}</td></tr>))}</tbody>
        </table></div>)}
    </div>
  );
}
