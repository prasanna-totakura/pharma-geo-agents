import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { auditEditable, logEvent, recomputePage } from '@/lib/server/store';

/** Undo a decision while the audit is still open. The decision stays in the log, marked undone. */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const [d] = await db.select().from(schema.decisions).where(eq(schema.decisions.id, id));
  if (!d) return NextResponse.json({ error: 'Decision not found.' }, { status: 404 });
  if (d.undone) return NextResponse.json({ error: 'Already undone.' }, { status: 409 });
  if (!(await auditEditable(d.auditId))) return NextResponse.json({ error: 'The audit is completed; decisions are locked.' }, { status: 409 });
  const pl = d.payload as Record<string, unknown>;
  if (d.findingId) {
    await db.update(schema.findings).set({ state: String(pl.from ?? 'open') }).where(eq(schema.findings.id, d.findingId));
  } else if (d.pageId && d.kind === 'mlr_approve' && typeof pl.key === 'string') {
    const [p] = await db.select().from(schema.pages).where(eq(schema.pages.id, d.pageId));
    const ev = { ...p.evidence };
    if (ev[pl.key]) ev[pl.key] = { ...ev[pl.key], source: String(pl.from ?? 'detected'), note: (ev[pl.key].note ?? '').replace(/^MLR approved \([^)]*\)\.\s*/, '') };
    await db.update(schema.pages).set({ evidence: ev }).where(eq(schema.pages.id, d.pageId));
    await recomputePage(d.pageId);
  } else if (d.pageId && d.kind === 'confirm_type') {
    const from = pl.from as { pageType: string; audience: string };
    await db.update(schema.pages).set({ pageType: from.pageType, audience: from.audience, typeConfirmed: false, classifiedBy: 'rules' }).where(eq(schema.pages.id, d.pageId));
    await recomputePage(d.pageId);
  }
  await db.update(schema.decisions).set({ undone: true }).where(eq(schema.decisions.id, id));
  await logEvent(d.auditId, `Decision undone (${d.kind}).`);
  return NextResponse.json({ ok: true });
}
