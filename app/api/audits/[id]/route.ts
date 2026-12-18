import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { auditSummary } from '@/lib/audit/summary';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await auditSummary((await params).id);
  if (!s) return NextResponse.json({ error: 'Audit not found.' }, { status: 404 });
  return NextResponse.json(s);
}

/** Delete a draft (not started) or a failed audit. Audits with results are kept as records. */
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const [a] = await db.select().from(schema.audits).where(eq(schema.audits.id, id));
  if (!a) return NextResponse.json({ error: 'Audit not found.' }, { status: 404 });
  const pages = await db.select({ id: schema.pages.id }).from(schema.pages).where(eq(schema.pages.auditId, id)).limit(1);
  if (a.status !== 'queued' && !(a.status === 'failed' && !pages.length)) return NextResponse.json({ error: 'Only a draft or a failed audit can be deleted.' }, { status: 409 });
  await db.delete(schema.audits).where(eq(schema.audits.id, id));
  return NextResponse.json({ ok: true });
}
