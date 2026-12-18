// Lightweight per-audit rows for Projects and the Dashboard: status, page count, open critical/high findings,
// site schema health (correct ÷ expected, from stored page health) and MLR queue. No recomputation here.
import { desc, sql } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { siteHealth, type Health } from '@/lib/schema/health';
import { displayStatus, STATUS_LABEL } from './run';

export type AuditRow = {
  id: string; name: string; startUrl: string; host: string; mode: string; pageLimit: number; market: string; domains: string[];
  createdAt: string; updatedAt: string; status: string; statusLabel: string; pages: number;
  critical: number; high: number; undecided: number; mlr: number; health: number | null;
  /** Pages whose HTML has any JSON-LD; 0 means a 0% health is "no structured data", not a calculation fault. */
  markupPages: number; healthCorrect: number; healthExpected: number;
  /** Failed audits: the first sentence of why the site or start page could not be reached. */
  failReason: string | null;
};

const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

export async function listAudits(limit = 200): Promise<AuditRow[]> {
  const db = await getDb();
  const audits = await db.select().from(schema.audits).orderBy(desc(schema.audits.updatedAt)).limit(limit);
  const pages = await db.select({ id: schema.pages.id, auditId: schema.pages.auditId, health: schema.pages.health, hasMarkup: sql<boolean>`length(trim(${schema.pages.existingJsonld})) > 0` }).from(schema.pages);
  const fc = await db.select({ auditId: schema.findings.auditId, severity: schema.findings.severity, layer: schema.findings.layer, n: sql<number>`count(*)::int` })
    .from(schema.findings).where(sql`${schema.findings.state} = 'open'`).groupBy(schema.findings.auditId, schema.findings.severity, schema.findings.layer);
  const bad = await db.select({ auditId: schema.auditUrls.auditId, reason: schema.auditUrls.reason, position: schema.auditUrls.position })
    .from(schema.auditUrls).where(sql`${schema.auditUrls.state} <> 'done' and ${schema.auditUrls.reason} is not null`).orderBy(schema.auditUrls.position);
  // A sentence ends at ". " or the end, not at the dots of a host name (www.example.com).
  const firstSentence = (r: string) => { const t = r.replace(/^Site not reachable: /, ''); const m = t.match(/^(HTTP \d{3}: )?[\s\S]*?\.(?=\s|$)/); return (m ? m[0] : t).replace(/^./, (c) => c.toUpperCase()); };
  return audits.map((a) => {
    const ps = pages.filter((p) => p.auditId === a.id);
    const withH = ps.filter((p) => (p.health as Partial<Health>)?.rows).map((p) => ({ id: p.id, health: p.health as unknown as Health }));
    const sh = withH.length ? siteHealth(withH) : null;
    const f = fc.filter((x) => x.auditId === a.id);
    const cnt = (pred: (x: (typeof f)[number]) => boolean) => f.filter(pred).reduce((s, x) => s + Number(x.n), 0);
    const prof = (a.profile ?? {}) as { market?: string; domains?: string[] };
    const st = displayStatus(a, ps.length);
    return {
      id: a.id, name: a.name, startUrl: a.startUrl, host: hostOf(a.startUrl), mode: a.mode, pageLimit: a.pageLimit,
      market: prof.market ?? 'United States', domains: prof.domains?.length ? prof.domains : [hostOf(a.startUrl)],
      createdAt: new Date(a.createdAt).toISOString(), updatedAt: new Date(a.updatedAt).toISOString(), status: st, statusLabel: STATUS_LABEL[st], pages: ps.length,
      critical: cnt((x) => x.severity === 'critical'), high: cnt((x) => x.severity === 'high'), undecided: cnt(() => true), mlr: cnt((x) => x.layer === 'pharma'),
      health: sh && sh.expected ? sh.pct : null,
      failReason: st === 'failed' ? (() => { const b = bad.find((x) => x.auditId === a.id); return b?.reason ? firstSentence(b.reason) : null; })() : null,
      markupPages: ps.filter((p) => p.hasMarkup).length, healthCorrect: sh?.correct ?? 0, healthExpected: sh?.expected ?? 0,
    };
  });
}

/** Dashboard source: the latest completed audit that analysed at least one page; else the latest one in review. */
export function latestAudit(rows: AuditRow[]): AuditRow | undefined {
  return rows.find((r) => r.status === 'complete' && r.pages > 0) ?? rows.find((r) => r.status === 'review' && r.pages > 0);
}
