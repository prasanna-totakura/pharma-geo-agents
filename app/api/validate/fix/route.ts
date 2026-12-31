import { NextResponse } from 'next/server';
import { z } from 'zod';
import { validate } from '@/lib/schema/validator';
import { applyAll, applyFix } from '@/lib/schema/validator/fixes';
import { pageContext } from '@/lib/server/context';

const Body = z.object({ text: z.string().max(500_000), pageId: z.string().optional(), findingId: z.string().optional(), all: z.boolean().optional() });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || (!parsed.data.findingId && !parsed.data.all)) return NextResponse.json({ error: 'Send { text, findingId } or { text, all: true }.' }, { status: 400 });
  const { text, pageId, findingId, all } = parsed.data;
  const ctx = (pageId ? await pageContext(pageId) : null) ?? undefined;
  const out = all ? applyAll(text, { ctx }) : (() => { const r = applyFix(text, findingId!, { ctx }); return { text: r.text, applied: r.applied ? [r.applied] : [] }; })();
  return NextResponse.json({ text: out.text, applied: out.applied.map((f) => ({ id: f.id, label: f.fix?.label, message: f.message })), result: validate(out.text, { ctx }) });
}
