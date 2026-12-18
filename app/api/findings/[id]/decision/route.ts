import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db';
import { auditEditable, logEvent } from '@/lib/server/store';

const Body = z.object({ kind: z.enum(['confirm', 'accept', 'mlr_approve', 'mlr_reject']), note: z.string().max(1000).optional() });
const NEXT: Record<string, string> = { confirm: 'confirmed', accept: 'accepted', mlr_approve: 'mlr_approved', mlr_reject: 'mlr_rejected' };

/**
 * Record a review decision. Decisions are records only: a finding resolves when a re-crawl no longer
 * shows it. Pharma findings need an MLR decision; technical ones are confirmed (to fix) or accepted.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: 'Choose a decision.' }, { status: 400 });
  const db = await getDb();
  const [f] = await db.select().from(schema.findings).where(eq(schema.findings.id, id));
  if (!f) return NextResponse.json({ error: 'Finding not found.' }, { status: 404 });
  if (!(await auditEditable(f.auditId))) return NextResponse.json({ error: 'The audit is completed; decisions are locked.' }, { status: 409 });
  const pharma = f.layer === 'pharma';
  if (pharma && !b.data.kind.startsWith('mlr_')) return NextResponse.json({ error: 'Pharma findings need an MLR decision (approve or reject).' }, { status: 400 });
  if (!pharma && b.data.kind.startsWith('mlr_')) return NextResponse.json({ error: 'MLR decisions apply to pharma findings only.' }, { status: 400 });
  if (pharma && f.severity === 'critical' && b.data.kind === 'mlr_approve' && !b.data.note?.trim()) return NextResponse.json({ error: 'Approving a critical pharma finding needs a note (approval reference).' }, { status: 400 });
  const [d] = await db.insert(schema.decisions).values({ auditId: f.auditId, pageId: f.pageId, findingId: f.id, kind: b.data.kind, payload: { from: f.state, to: NEXT[b.data.kind], note: b.data.note ?? '', rule: f.rule } }).returning();
  await db.update(schema.findings).set({ state: NEXT[b.data.kind] }).where(eq(schema.findings.id, id));
  await logEvent(f.auditId, `Decision: ${b.data.kind.replace('_', ' ')} on ${f.rule}.`);
  return NextResponse.json({ ok: true, decisionId: d.id, state: NEXT[b.data.kind] });
}
