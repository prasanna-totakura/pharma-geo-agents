import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BlockedUrlError, checkUrl } from '@/lib/crawl/guard';
import { loadRobots } from '@/lib/crawl/robots';
import { crawlPage } from '@/lib/crawl/page';
import { suggestPageType } from '@/lib/llm';
import { createAudit, logEvent, storePage } from '@/lib/server/store';
import { getDb, schema } from '@/lib/db';
import { eq } from 'drizzle-orm';

export const maxDuration = 60;
const Body = z.object({ url: z.string().min(4).max(2000), brand: z.string().max(80).optional(), molecule: z.string().max(120).optional(), organisation: z.string().max(160).optional() });

/** Crawl one public page (Generator entry point). Creates a single-page audit to hold it. */
export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: 'Enter a page URL.' }, { status: 400 });
  let u: URL;
  try { u = checkUrl(/^[a-z][a-z0-9+.-]*:/i.test(b.data.url.trim()) && !/^[^:/]+:\d+(\/|$)/.test(b.data.url.trim()) ? b.data.url.trim() : `https://${b.data.url.trim()}`); }
  catch (e) { return NextResponse.json({ error: e instanceof BlockedUrlError ? e.reason : 'Invalid URL.' }, { status: 400 }); }
  const robots = await loadRobots(u.origin);
  if (robots.unreachable) return NextResponse.json({ error: `Could not reach ${u.hostname}: ${robots.unreachable}` }, { status: 422 });
  if (!(await robots.isAllowed(u.toString()))) return NextResponse.json({ error: `Not crawled: ${robots.note.includes('stopped') ? robots.note : 'robots.txt disallows this page for our crawler.'}` }, { status: 422 });
  const profile = { brand: b.data.brand?.trim() || undefined, molecule: b.data.molecule?.trim() || undefined, organisation: b.data.organisation?.trim() || undefined };
  const r = await crawlPage(u.toString(), u.origin, profile);
  if (!r.ok) return NextResponse.json({ error: `Could not analyse ${u.hostname}${u.pathname === '/' ? '' : u.pathname}: ${r.reason}` }, { status: 422 });
  let llmNote: string | undefined;
  if (r.page.pageType === 'Other') {
    const s = await suggestPageType(r.page.finalUrl, r.page.segments);
    if (s.pageType) { r.page.pageType = s.pageType; llmNote = s.note; }
  }
  const audit = await createAudit({ startUrl: u.toString(), mode: 'single', pageLimit: 1, profile: { ...profile, brand: profile.brand ?? r.page.detectedBrand, molecule: profile.molecule ?? r.page.evidence['Drug.nonProprietaryName']?.value } });
  const page = await storePage(audit.id, u.origin, r.page, audit.profile, llmNote);
  const db = await getDb();
  await db.update(schema.audits).set({ status: 'complete', completedAt: new Date(), robotsNote: robots.note }).where(eq(schema.audits.id, audit.id));
  await db.update(schema.auditUrls).set({ state: 'done', attemptedAt: new Date() }).where(eq(schema.auditUrls.auditId, audit.id));
  await logEvent(audit.id, `Crawled ${page.finalUrl} (${page.pageType}).`);
  return NextResponse.json({ pageId: page.id, auditId: audit.id, pageType: page.pageType, robots: robots.note });
}
