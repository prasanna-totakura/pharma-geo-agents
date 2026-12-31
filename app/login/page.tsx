'use client';
import { useState } from 'react';

export default function Login() {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="wrap" style={{ maxWidth: 420, margin: '60px auto' }}>
      <div className="card">
        <h1 style={{ marginBottom: 6 }}>Sign in</h1>
        <p className="muted">Enter the workspace password.</p>
        <form onSubmit={async (e) => {
          e.preventDefault(); setBusy(true); setErr('');
          const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw }) });
          setBusy(false);
          if (r.ok) location.href = new URLSearchParams(location.search).get('next') || '/';
          else setErr((await r.json()).error ?? 'Sign-in failed.');
        }}>
          <label className="fl" htmlFor="pw">Password</label>
          <input id="pw" type="password" className="i" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus autoComplete="current-password" />
          {err && <p className="critical small" style={{ marginTop: 8 }}>{err}</p>}
          <button className="btn pri" disabled={busy} style={{ marginTop: 12 }}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </div>
    </div>
  );
}
