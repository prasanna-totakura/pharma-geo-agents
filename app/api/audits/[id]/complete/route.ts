import { NextResponse } from 'next/server';
import { and, eq, ne } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { logEvent } from '@/lib/server/store';

/** Close the review. Open undecided findings need explicit confirmation; nothing is published. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const db = await getDb();
  const [a] = await db.select().from(schema.audits).where(eq(schema.audits.id, id));
  if (!a) return NextResponse.json({ error: 'Audit not found.' }, { status: 404 });
  const analysed = await db.select({ id: schema.pages.id }).from(schema.pages).where(eq(schema.pages.auditId, id)).limit(1);
  if (!analysed.length) return NextResponse.json({ error: 'No pages were retrieved, so there is nothing to review. Run the audit again or change the scope.' }, { status: 409 });
  if (a.status !== 'review') return NextResponse.json({ error: 'Only an audit in review can be completed.' }, { status: 409 });
  const open = await db.select({ id: schema.findings.id }).from(schema.findings).where(and(eq(schema.findings.auditId, id), eq(schema.findings.state, 'open'), ne(schema.findings.severity, 'info')));
  if (open.length && !body?.confirmOpen) return NextResponse.json({ error: `${open.length} finding(s) have no decision yet.`, open: open.length }, { status: 409 });
  await db.update(schema.audits).set({ status: 'complete', completedAt: new Date(), updatedAt: new Date() }).where(eq(schema.audits.id, id));
  await logEvent(id, `Audit completed${open.length ? ` with ${open.length} undecided finding(s) carried forward` : ''}. Human review required before any markup is published.`);
  return NextResponse.json({ ok: true });
}
