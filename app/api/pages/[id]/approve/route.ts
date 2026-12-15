import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db';
import { isGatedField as isGated } from '@/lib/schema/repository.config';
import { auditEditable, logEvent, recomputePage } from '@/lib/server/store';

const Body = z.object({ key: z.string().regex(/^[A-Za-z]+\.[A-Za-z]+$/), reference: z.string().min(2).max(200) });

/** Record MLR approval of a gated value that was detected on the page. The value itself is not changed. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: 'Give the property and an approval reference (e.g. the MLR job code).' }, { status: 400 });
  const db = await getDb();
  const [p] = await db.select().from(schema.pages).where(eq(schema.pages.id, id));
  if (!p) return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
  if (!(await auditEditable(p.auditId))) return NextResponse.json({ error: 'The audit is completed; decisions are locked.' }, { status: 409 });
  const [type, prop] = b.data.key.split('.');
  const ev = { ...p.evidence };
  const cur = ev[b.data.key];
  if (!cur?.value) return NextResponse.json({ error: 'No page evidence for this property; there is nothing to approve. It stays empty.' }, { status: 422 });
  if (!isGated(type, prop)) return NextResponse.json({ error: 'This property is not approval-gated.' }, { status: 400 });
  ev[b.data.key] = { ...cur, source: 'approved', note: `MLR approved (${b.data.reference}). ${cur.note ?? ''}`.trim() };
  await db.update(schema.pages).set({ evidence: ev }).where(eq(schema.pages.id, id));
  await db.insert(schema.decisions).values({ auditId: p.auditId, pageId: id, kind: 'mlr_approve', payload: { key: b.data.key, reference: b.data.reference, from: cur.source, to: 'approved' } });
  await logEvent(p.auditId, `MLR approval recorded for ${b.data.key} (${b.data.reference}).`);
  await recomputePage(id);
  return NextResponse.json({ ok: true });
}
