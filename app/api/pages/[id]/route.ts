import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db';
import { pageContext } from '@/lib/server/context';
import { refreshFindings } from '@/lib/server/store';
import { PAGE_TYPES } from '@/lib/schema/pageTypes';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const [p] = await db.select().from(schema.pages).where(eq(schema.pages.id, id));
  if (!p) return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
  const findings = await db.select().from(schema.findings).where(eq(schema.findings.pageId, id));
  const { text: _t, segments: _s, ...rest } = p; void _t; void _s;
  return NextResponse.json({ page: rest, findings });
}

const Patch = z.object({ pageType: z.enum(PAGE_TYPES).optional(), audience: z.enum(['Patient', 'Clinician', 'General']).optional() });

/** Analyst confirms or corrects the page type / audience. Recorded as a decision; findings re-run. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = Patch.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: 'Invalid page type or audience.' }, { status: 400 });
  const db = await getDb();
  const [p] = await db.select().from(schema.pages).where(eq(schema.pages.id, id));
  if (!p) return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
  await db.update(schema.pages).set({ ...b.data, typeConfirmed: true, classifiedBy: 'analyst' }).where(eq(schema.pages.id, id));
  await db.insert(schema.decisions).values({ auditId: p.auditId, pageId: id, kind: 'confirm_type', payload: { from: { pageType: p.pageType, audience: p.audience }, to: b.data } });
  const ctx = await pageContext(id);
  if (ctx) await refreshFindings(id, ctx);
  return NextResponse.json({ ok: true });
}
