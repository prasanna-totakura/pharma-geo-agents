import { NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db';
import { healthOf } from '@/lib/schema/health';
import { siteScopeOf } from '@/lib/server/store';
import { pageContext } from '@/lib/server/context';
import { validate } from '@/lib/schema/validator';

const Body = z.object({ pageId: z.string(), jsonld: z.string().max(500_000), source: z.enum(['generated', 'fixed', 'manual']) });

/** Save a draft version (never published). An unchanged save is not a new version. */
export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: 'Invalid version.' }, { status: 400 });
  const ctx = await pageContext(b.data.pageId);
  if (!ctx) return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
  const db = await getDb();
  const [p] = await db.select().from(schema.pages).where(eq(schema.pages.id, b.data.pageId));
  const [last] = await db.select().from(schema.schemaVersions).where(eq(schema.schemaVersions.pageId, p.id)).orderBy(desc(schema.schemaVersions.createdAt)).limit(1);
  if (last && last.jsonld === b.data.jsonld) return NextResponse.json({ version: last, unchanged: true });
  const v = validate(b.data.jsonld, { ctx });
  const [row] = await db.insert(schema.schemaVersions).values({ auditId: p.auditId, pageId: p.id, url: p.finalUrl, source: b.data.source, jsonld: b.data.jsonld, score: healthOf(ctx, b.data.jsonld, { siteScope: await siteScopeOf(p.id) }).pct, blocked: v.blocked }).returning();
  return NextResponse.json({ version: row, unchanged: false });
}

export async function GET(req: Request) {
  const pageId = new URL(req.url).searchParams.get('pageId');
  if (!pageId) return NextResponse.json({ error: 'pageId required.' }, { status: 400 });
  const db = await getDb();
  const rows = await db.select().from(schema.schemaVersions).where(and(eq(schema.schemaVersions.pageId, pageId))).orderBy(desc(schema.schemaVersions.createdAt));
  return NextResponse.json({ versions: rows });
}
