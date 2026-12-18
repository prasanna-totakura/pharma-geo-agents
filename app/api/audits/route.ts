import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAudit } from '@/lib/server/store';
import { BlockedUrlError } from '@/lib/crawl/guard';
import { listAudits } from '@/lib/audit/list';

const Body = z.object({
  name: z.string().max(120).optional(),
  mode: z.enum(['single', 'list', 'domain']),
  startUrl: z.string().min(4).max(2000),
  urls: z.array(z.string().max(2000)).max(200).optional(),
  pageLimit: z.number().int().min(1).max(200).optional(),
  profile: z.object({ brand: z.string().max(80).optional(), molecule: z.string().max(120).optional(), organisation: z.string().max(160).optional() }).optional(),
});
const withScheme = (s: string) => (/^[a-z][a-z0-9+.-]*:/i.test(s.trim()) && !/^[^:/]+:\d+(\/|$)/.test(s.trim()) ? s.trim() : `https://${s.trim()}`);

export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: 'Enter a start URL and choose a scope.' }, { status: 400 });
  const profile = Object.fromEntries(Object.entries(b.data.profile ?? {}).map(([k, v]) => [k, v?.trim() || undefined]).filter(([, v]) => v));
  try {
    const a = await createAudit({ ...b.data, startUrl: withScheme(b.data.startUrl), urls: b.data.urls?.filter((u) => u.trim()).map(withScheme), profile });
    return NextResponse.json({ id: a.id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof BlockedUrlError ? e.reason : 'Invalid URL.' }, { status: 400 });
  }
}

export async function GET() {
  return NextResponse.json({ audits: await listAudits() });
}
