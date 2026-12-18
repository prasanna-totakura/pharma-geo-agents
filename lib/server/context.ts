// Load a PageContext for a stored page (validator/generator context). Server only.
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import type { Audience, PageContext } from '@/lib/schema/types';

export async function pageContext(pageId: string): Promise<PageContext | null> {
  const db = await getDb();
  const [p] = await db.select().from(schema.pages).where(eq(schema.pages.id, pageId));
  if (!p) return null;
  const [a] = await db.select().from(schema.audits).where(eq(schema.audits.id, p.auditId));
  const siblings = await db.select({ url: schema.pages.finalUrl, pageType: schema.pages.pageType, existing: schema.pages.existingJsonld })
    .from(schema.pages).where(eq(schema.pages.auditId, p.auditId));
  const siteIds = new Set<string>();
  for (const s of siblings) for (const m of s.existing.matchAll(/"@id"\s*:\s*"([^"]+)"\s*,/g)) siteIds.add(m[1]);
  const product = siblings.find((s) => s.pageType === 'Branded medicine');
  return {
    url: p.finalUrl, origin: a?.origin ?? new URL(p.finalUrl).origin, pageType: p.pageType, audience: p.audience as Audience,
    title: p.title, h1: p.h1, text: p.text, crumbs: p.crumbs, faq: p.faq,
    evidence: p.evidence as PageContext['evidence'], profile: a?.profile ?? {}, productUrl: product?.url, siteIds: [...siteIds],
  };
}
