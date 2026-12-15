import { NextResponse } from 'next/server';
import { auditSummary } from '@/lib/audit/summary';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await auditSummary((await params).id);
  if (!s) return NextResponse.json({ error: 'Audit not found.' }, { status: 404 });
  return NextResponse.json(s);
}
