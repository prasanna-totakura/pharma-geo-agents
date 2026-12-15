'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/Icon';

type Mode = 'single' | 'list' | 'domain';

export default function NewAudit() {
  const r = useRouter();
  const [mode, setMode] = useState<Mode>('domain');
  const [url, setUrl] = useState('');
  const [list, setList] = useState('');
  const [limit, setLimit] = useState(5);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState(''); const [molecule, setMolecule] = useState(''); const [org, setOrg] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  async function start(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    const urls = list.split(/\s+/).filter(Boolean);
    const startUrl = mode === 'list' ? urls[0] ?? '' : url;
    const res = await fetch('/api/audits', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, mode, startUrl, urls: mode === 'list' ? urls : undefined, pageLimit: mode === 'single' ? 1 : limit, profile: { brand, molecule, organisation: org } }) });
    const j = await res.json(); setBusy(false);
    if (!res.ok) return setErr(j.error ?? 'Could not create the audit.');
    r.push(`/audits/${j.id}?start=1`);
  }

  return (
    <div className="wrap">
      <div className="ph"><h1>New audit</h1><p className="muted">Retrieve public pages, validate their JSON-LD, score schema health and queue findings for technical and MLR review.</p></div>
      <form className="card stack" onSubmit={start} style={{ maxWidth: 860 }}>
        <div>
          <span className="fl">Scope</span>
          <div className="seg" role="radiogroup">
            {(['single', 'list', 'domain'] as Mode[]).map((m) => <button type="button" key={m} role="radio" aria-checked={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{m === 'single' ? 'Single page' : m === 'list' ? 'URL list' : 'Domain'}</button>)}
          </div>
        </div>
        {mode === 'list'
          ? <label><span className="fl">URLs (one per line; all on one site)</span><textarea rows={6} value={list} onChange={(e) => setList(e.target.value)} placeholder="https://www.example.com/page-a&#10;https://www.example.com/page-b" /></label>
          : <label><span className="fl">{mode === 'single' ? 'Page URL' : 'Start URL (the domain of this URL is the scope)'}</span><input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.example.com/" required /></label>}
        <div className="row">
          {mode !== 'single' && <label><span className="fl">Page limit</span><input type="number" min={1} max={200} value={limit} onChange={(e) => setLimit(Number(e.target.value))} /></label>}
          <label><span className="fl">Audit name (optional)</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
        </div>
        <details>
          <summary className="fl" style={{ cursor: 'pointer' }}>Brand profile (optional; otherwise learned from the site)</summary>
          <div className="row">
            <label><span className="fl">Brand</span><input value={brand} onChange={(e) => setBrand(e.target.value)} /></label>
            <label><span className="fl">Molecule</span><input value={molecule} onChange={(e) => setMolecule(e.target.value)} /></label>
            <label><span className="fl">Organisation</span><input value={org} onChange={(e) => setOrg(e.target.value)} /></label>
          </div>
        </details>
        <div className="note">Only public pages on the same site are retrieved. robots.txt is respected, login pages are skipped, no credentials are sent, and private or internal addresses are refused. Page text is treated as data, never as instructions.</div>
        {err && <div className="errbox" role="alert">{err}</div>}
        <div><button className="btn pri" disabled={busy}><Icon name="scan" />{busy ? 'Creating…' : 'Start audit'}</button></div>
      </form>
    </div>
  );
}
