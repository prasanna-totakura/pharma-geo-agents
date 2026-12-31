import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAudit } from '@/lib/server/store';
import { BlockedUrlError } from '@/lib/crawl/guard';
import { listAudits } from '@/lib/audit/list';
import RULES from '@/config/rules.json';

const Body = z.object({
  name: z.string().max(120).optional(),
  mode: z.enum(['single', 'list', 'domain', 'sitemap']),
  startUrl: z.string().min(4).max(2000),
  urls: z.array(z.string().max(2000)).max(50, 'Enter no more than 50 URLs.').optional(),
  draft: z.boolean().optional(),
  pageLimit: z.number().int().min(1).max(200).optional(),
  profile: z.object({ brand: z.string().max(80).optional(), molecule: z.string().max(120).optional(), organisation: z.string().max(160).optional(),
    market: z.enum(['United States', 'United Kingdom', 'Germany']).optional(), siteType: z.enum(Object.keys(RULES.siteTypes) as [string, ...string[]]).optional(), domains: z.array(z.string().max(253)).max(20).optional(), sitemapUrl: z.string().max(2000).optional() }).optional(),
});
const normHost = (h: string) => h.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
const withScheme = (s: string) => (/^[a-z][a-z0-9+.-]*:/i.test(s.trim()) && !/^[^:/]+:\d+(\/|$)/.test(s.trim()) ? s.trim() : `https://${s.trim()}`);

export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: b.error.issues.find((i) => /^Enter/.test(i.message))?.message ?? 'Enter a start URL and choose a scope.' }, { status: 400 });
  const raw = b.data.profile ?? {};
  const domains = [...new Set((raw.domains ?? []).map(normHost).filter(Boolean))];
  const inScope = (u: string) => { try { const h = normHost(new URL(withScheme(u)).hostname); return !domains.length || domains.some((d) => h === d || h.endsWith(`.${d}`)); } catch { return false; } };
  if (raw.domains && !domains.length) return NextResponse.json({ error: 'Enter at least one domain in scope.' }, { status: 400 });
  if (!inScope(b.data.startUrl)) return NextResponse.json({ error: `${b.data.mode === 'single' ? 'Page URL' : 'Start URL'}: outside the domains in scope.` }, { status: 400 });
  const outside = (b.data.urls ?? []).filter((u) => u.trim() && !inScope(u));
  if (outside.length) return NextResponse.json({ error: `URLs to audit: ${outside.length} outside the domains in scope (${outside.slice(0, 2).join(', ')}).` }, { status: 400 });
  if (raw.sitemapUrl?.trim() && !inScope(raw.sitemapUrl)) return NextResponse.json({ error: 'Sitemap URL: outside the domains in scope.' }, { status: 400 });
  const profile = Object.fromEntries(Object.entries({ ...raw, domains: domains.length ? domains : undefined, sitemapUrl: raw.sitemapUrl?.trim() ? withScheme(raw.sitemapUrl) : undefined })
    .map(([k, v]) => [k, typeof v === 'string' ? v.trim() || undefined : v]).filter(([, v]) => v));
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
