import { NextResponse } from 'next/server';
import { desc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

/** Recent crawled pages, for choosing validator/generator context. */
export async function GET() {
  const db = await getDb();
  const rows = await db.select({ id: schema.pages.id, url: schema.pages.finalUrl, pageType: schema.pages.pageType, auditId: schema.pages.auditId })
    .from(schema.pages).orderBy(desc(schema.pages.createdAt)).limit(200);
  return NextResponse.json({ pages: rows });
}
