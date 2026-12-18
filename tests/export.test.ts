import { afterAll, beforeAll, describe, expect, it } from 'vitest';
process.env.DATABASE_URL = 'memory://';
import ExcelJS from 'exceljs';
import { getDb, schema } from '@/lib/db';
import { runBatch } from '@/lib/audit/run';
import { findingsCsv, jsonldExport, workbook } from '@/lib/audit/export';
import { startFixtureSite } from './helpers/fixtureServer';

describe('exports (SAMPLE DATA site)', () => {
  let site: Awaited<ReturnType<typeof startFixtureSite>>;
  let id = '';
  beforeAll(async () => {
    site = await startFixtureSite();
    const db = await getDb();
    const [a] = await db.insert(schema.audits).values({ name: 'SAMPLE export', startUrl: `${site.origin}/`, origin: site.origin, mode: 'domain', pageLimit: 10 }).returning();
    await db.insert(schema.auditUrls).values({ auditId: a.id, url: `${site.origin}/`, position: 0 });
    id = a.id;
    for (let i = 0; i < 10; i++) if ((await runBatch(a.id, { maxUrls: 5, fetch: { allowPrivateForTests: true } })).finished) break;
  });
  afterAll(async () => { await site.close(); });

  it('JSON-LD export: drafts per page, no Product/Offer, gated values withheld, review note', async () => {
    const j = await jsonldExport(id);
    expect(j.status).toMatch(/DRAFT/);
    expect(j.reviewNote).toMatch(/Human review required/);
    const all = JSON.stringify(j.pages.map((p) => p.jsonld));
    expect(all).not.toMatch(/"Product"|"Offer"/);
    expect(all).not.toMatch(/active liver disease/); // gated warning not output without approval
    const dosing = j.pages.find((p) => p.url.endsWith('/hcp/dosing'))!;
    expect(dosing.gatedAwaitingApproval).toEqual(expect.arrayContaining(['DoseSchedule.doseValue', 'ApprovedIndication.name']));
  });

  it('CSV: header, findings rows, formula injection neutralised', async () => {
    const csv = await findingsCsv(id);
    expect(csv.split('\r\n')[0]).toMatch(/Human review required/);
    expect(csv).toMatch(/Severity,Layer,Rule/);
    expect(csv).toMatch(/Critical,Pharma/);
    expect(csv.split('\r\n').every((l) => !/(^|,)[=+@]/.test(l))).toBe(true);
  });

  it('XLSX: all sheets present and the MLR queue shows the source section', async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await workbook(id)) as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Summary', 'Pages', 'Findings', 'Schema health', 'MLR queue', 'GEO readiness', 'Decisions', 'JSON-LD drafts']);
    const q = wb.getWorksheet('MLR queue')!;
    const rows = q.getSheetValues().slice(2).map((r) => (r as unknown[]).slice(1));
    expect(rows.some((r) => r[1] === 'Drug.warning' && r[3] === 'Important Safety Information')).toBe(true);
  });
});
