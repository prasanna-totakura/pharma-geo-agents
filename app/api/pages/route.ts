import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

/** Crawled pages for choosing validator/generator context, with the audit (project) they belong to. */
export async function GET() {
  const db = await getDb();
  const rows = await db.select({ id: schema.pages.id, url: schema.pages.finalUrl, pageType: schema.pages.pageType, auditId: schema.pages.auditId, auditName: schema.audits.name })
    .from(schema.pages).innerJoin(schema.audits, eq(schema.audits.id, schema.pages.auditId)).orderBy(desc(schema.pages.createdAt)).limit(300);
  return NextResponse.json({ pages: rows });
}
