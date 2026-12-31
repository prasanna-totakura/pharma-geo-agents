import { Suspense } from 'react';
import AuditClient from './AuditClient';

export default async function AuditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense fallback={<div className="wrap"><p className="muted">Loading…</p></div>}><AuditClient id={id} /></Suspense>;
}
