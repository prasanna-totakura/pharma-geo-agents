'use client';
export function SignOut() {
  return (
    <button className="btn" onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); location.href = '/login'; }}>Sign out</button>
  );
}
