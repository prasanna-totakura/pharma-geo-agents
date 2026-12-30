// Audit exports: JSON-LD drafts, CSV findings, XLSX workbook and the report data. Server only.
// Every export says "Human review required" and is labelled as a draft; nothing is published.
import ExcelJS from 'exceljs';
import { desc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { healthOf } from '@/lib/schema/health';
import { siteScopeOf } from '@/lib/server/store';
import { auditSummary } from './summary';
import { pageContext } from '@/lib/server/context';
import { generate } from '@/lib/schema/generator';
import { validate, REVIEW_NOTE } from '@/lib/schema/validator';
import { LAYER_LABEL, SEVERITY_LABEL, type Layer, type Severity } from '@/lib/schema/types';
import { checkDraft } from '@/lib/server/checked';
import { OWNER_LABEL, ownerOf } from '@/lib/schema/severity';
import type { Removed, TrailRow } from '@/lib/schema/checker';

export type Draft = { pageId: string; url: string; pageType: string; source: 'saved version' | 'generated'; savedAt?: string; score: number | null; blocked: boolean; jsonld: string; gatedAwaitingApproval: string[];
  /** Part E: the checker passed; only exportable drafts are written to the export. */
  exportable: boolean; notExportable: string[]; removed: Removed[]; trail: TrailRow[] };

/** One draft per page: the latest saved version if there is one, else a fresh evidence-only generation. */
export async function drafts(auditId: string): Promise<Draft[]> {
  const db = await getDb();
  const pages = await db.select().from(schema.pages).where(eq(schema.pages.auditId, auditId));
  const out: Draft[] = [];
  for (const p of pages) {
    const ctx = await pageContext(p.id);
    if (!ctx) continue;
    const [saved] = await db.select().from(schema.schemaVersions).where(eq(schema.schemaVersions.pageId, p.id)).orderBy(desc(schema.schemaVersions.createdAt)).limit(1);
    const g = generate(ctx, { existingJsonld: p.existingJsonld });
    // Maker → checker: the checker re-checks the draft independently and removes only what is Blocked and removable.
    const c = await checkDraft(p.id, ctx, saved?.jsonld ?? g.json, p.existingJsonld);
    const jsonld = c.json;
    const v = validate(jsonld, { ctx });
    out.push({
      pageId: p.id, url: p.finalUrl, pageType: p.pageType, source: saved ? 'saved version' : 'generated', savedAt: saved?.createdAt?.toISOString(),
      score: healthOf(ctx, jsonld, { siteScope: await siteScopeOf(p.id) }).pct, blocked: v.blocked, jsonld,
      gatedAwaitingApproval: [...new Set([...g.rows.filter((r) => r.state === 'Approval required').map((r) => `${r.type}.${r.prop}`), ...c.removed.filter((r) => r.owner === 'mlr').map((r) => r.path)])],
      exportable: c.check.exportable, removed: c.removed, trail: c.check.trail,
      notExportable: c.check.issues.filter((i) => i.level === 'blocked').map((i) => i.reason || i.message),
    });
  }
  return out;
}

export async function jsonldExport(auditId: string) {
  const s = (await auditSummary(auditId))!;
  const d = await drafts(auditId);
  return {
    audit: s.audit.name, exportedAt: new Date().toISOString(), status: 'DRAFT – not published',
    reviewNote: REVIEW_NOTE,
    // Nothing is exported until the checker passes: a Blocked draft is listed under notExportable, without its JSON-LD.
    pages: d.filter((x) => x.exportable).map((x) => ({ url: x.url, pageType: x.pageType, source: x.source, schemaHealth: x.score, gatedAwaitingApproval: x.gatedAwaitingApproval,
      removedByChecker: x.removed, jsonld: JSON.parse(x.jsonld), auditTrail: x.trail })),
    notExportable: d.filter((x) => !x.exportable).map((x) => ({ url: x.url, reasons: x.notExportable })),
  };
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  // Neutralise spreadsheet formulas in untrusted page-derived text.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const STATE: Record<string, string> = { open: 'No decision', confirmed: 'Confirmed – to fix', accepted: 'Risk accepted', mlr_pending: 'MLR pending', mlr_approved: 'MLR approved', mlr_rejected: 'MLR rejected', resolved: 'Resolved' };

export async function findingsCsv(auditId: string) {
  const s = (await auditSummary(auditId))!;
  const rows = [['Page URL', 'Page type', 'Page status', 'Schema health %', 'Blocked items', 'Severity', 'Layer', 'Rule', 'Finding', 'Path', 'Why it matters', 'Reason', 'Who must act', 'Decision']];
  for (const f of s.findings.filter((x) => x.severity !== 'note' || x.layer === 'pharma')) {
    const p = s.pages.find((x) => x.id === f.pageId)!;
    rows.push([p.url, p.pageType, p.status, p.health?.pct == null ? '' : String(p.health.pct), p.health ? String(p.health.blocked + p.health.needsApproval) : '', SEVERITY_LABEL[f.severity as Severity], LAYER_LABEL[f.layer as Layer], f.rule, f.message, f.path, f.why ?? '', f.reason ?? '', OWNER_LABEL[ownerOf({ severity: f.severity as Severity, category: f.category, state: f.state })], STATE[f.state] ?? f.state]);
  }
  return `${[[`# ${s.audit.name} · findings export · ${REVIEW_NOTE}`], ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

export async function workbook(auditId: string): Promise<Buffer> {
  const s = (await auditSummary(auditId))!;
  const d = await drafts(auditId);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Schema Intelligence';
  const sheet = (name: string, cols: [string, number][]) => {
    const ws = wb.addWorksheet(name);
    ws.columns = cols.map(([header, width]) => ({ header, width }));
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    return ws;
  };
  const txt = (v: unknown) => { const t = v == null ? '' : String(v); return /^[=+\-@]/.test(t) ? `'${t}` : t; };
  const sum = sheet('Summary', [['Item', 34], ['Value', 90]]);
  const m = s.metrics;
  ([
    ['Audit', s.audit.name], ['Start URL', s.audit.startUrl], ['Status', s.audit.statusLabel], ['Exported', new Date().toISOString()],
    ['Schema health (weighted: Must-have 60, Should-have 30, Optional 10)', m.health == null ? 'Not measured' : `${m.health}% (${m.healthTiers.map((t) => `${t.tier} ${t.score == null ? '–' : `${Math.round(t.score * 100)}%`}`).join(', ')}; Blocked ${m.healthBlocked})`],
    ['Key-type coverage', `${m.keyTypeCoverage}%`], ['Pages analysed', m.pages], ['Blocked pages (open Blocked finding)', m.blocked],
    ['Open findings', `${m.bySeverity.blocked} blocked · ${m.bySeverity.high} high · ${m.bySeverity.medium} medium · ${m.bySeverity.low} low`],
    ['GEO readiness checks passed', m.geo == null ? 'Not applicable' : `${m.geo}% (${m.geoPassed} of ${m.geoCounted} applicable checks)`], ['MLR queue', m.mlrQueue],
    ['Score', 'Schema health = Σ tier score × weight (Must-have 60, Should-have 30, Optional 10; tier score = correct ÷ expected; an empty tier\'s weight is shared by the others). Website score = average of the page scores. Blocked items are a gate shown next to the score, not part of it. Google eligibility is reported separately and not scored.'],
    ['Review', REVIEW_NOTE],
  ] as [string, unknown][]).forEach((r) => sum.addRow(r.map(txt)));
  const pg = sheet('Pages', [['URL', 60], ['Page type', 22], ['Audience', 12], ['Status', 26], ['Schema health %', 16], ['Blocked items', 14], ['Present types', 40], ['Missing types', 40], ['Blocked', 9], ['High', 9], ['Medium', 9], ['Low', 9]]);
  for (const p of s.pages) pg.addRow([p.url, p.pageType, p.audience, p.status, p.health?.pct ?? '', p.health ? p.health.blocked + p.health.needsApproval : '', p.present.join(', '), p.missing.join(', '), ...p.counts].map((v) => (typeof v === 'number' ? v : txt(v))));
  const fs = sheet('Findings', [['URL', 50], ['Severity', 10], ['Layer', 22], ['Rule', 18], ['Finding', 70], ['Path', 30], ['Why', 60], ['Decision', 20]]);
  for (const f of s.findings.filter((x) => x.severity !== 'note' || x.layer === 'pharma')) fs.addRow([s.pages.find((p) => p.id === f.pageId)?.url, SEVERITY_LABEL[f.severity as Severity], LAYER_LABEL[f.layer as Layer], f.rule, f.message, f.path, f.why, STATE[f.state] ?? f.state].map(txt));
  const hs = sheet('Schema health', [['URL', 50], ['Property', 34], ['Expected (evidence)', 60], ['Evidence source', 30], ['Found in the schema', 40], ['State', 10]]);
  for (const p of s.pages) for (const r of p.health?.rows ?? []) hs.addRow([p.url, `${r.type}.${r.prop}`, r.value, r.source, r.found, r.state].map(txt));
  const gq = sheet('MLR queue', [['URL', 50], ['Property', 30], ['Value found on page', 80], ['Source section', 30], ['Status', 18]]);
  for (const p of s.pages) for (const g of p.gated) gq.addRow([p.url, g.key, g.value, g.section ?? '', g.source === 'approved' ? 'MLR approved' : 'Approval required'].map(txt));
  const geo = sheet('GEO readiness', [['Check', 30], ['Result', 10], ['Detail', 90]]);
  for (const g of s.geo) geo.addRow([g.key, g.state, g.detail].map(txt));
  const dec = sheet('Decisions', [['When', 22], ['Decision', 16], ['Detail', 70], ['Undone', 8]]);
  for (const x of s.decisions) dec.addRow([x.createdAt.toISOString(), x.kind, txt(JSON.stringify(x.payload)), x.undone ? 'yes' : '']);
  const js = sheet('JSON-LD drafts', [['URL', 50], ['Source', 16], ['Schema health %', 16], ['Checker', 16], ['Held for MLR approval', 36], ['Removed by the checker', 50], ['JSON-LD (draft, not published)', 120]]);
  for (const x of d) js.addRow([x.url, x.source, x.score ?? '', x.exportable ? 'Passed' : 'Not exportable', x.gatedAwaitingApproval.join(', '), x.removed.map((r) => r.path).join('; '), x.exportable ? x.jsonld : '(not exported until the checker passes)'].map((v) => (typeof v === 'number' ? v : txt(v))));
  const ne = sheet('Not exportable', [['URL', 50], ['Why (Blocked)', 120]]);
  for (const x of d.filter((y) => !y.exportable)) for (const r of x.notExportable) ne.addRow([x.url, r].map(txt));
  const own = sheet('Who must act', [['URL', 50], ['Owner', 34], ['Severity', 10], ['Finding', 80], ['Reason', 80], ['Decision', 18]]);
  for (const f of s.findings.filter((x) => x.severity !== 'note')) own.addRow([s.pages.find((p) => p.id === f.pageId)?.url, OWNER_LABEL[ownerOf({ severity: f.severity as Severity, category: f.category, state: f.state })], SEVERITY_LABEL[f.severity as Severity], f.message, f.reason ?? '', STATE[f.state] ?? f.state].map(txt));
  const tr = sheet('Audit trail', [['Page URL', 50], ['Item', 30], ['Value', 50], ['Source text', 60], ['Selector', 30], ['Rule', 34], ['Checker result', 60], ['Approval status', 18]]);
  for (const x of d) for (const t of x.trail) tr.addRow([t.pageUrl, t.item, t.value, t.sourceText, t.selector, t.rule, t.checker, t.approval].map(txt));
  return Buffer.from(await wb.xlsx.writeBuffer());
}
