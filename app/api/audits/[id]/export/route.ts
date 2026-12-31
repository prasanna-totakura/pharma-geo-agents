import { auditSummary } from '@/lib/audit/summary';
import { findingsCsv, jsonldExport, workbook } from '@/lib/audit/export';

export const maxDuration = 60;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'audit';

/** ?format=jsonld | csv | xlsx — downloads; all marked as drafts for human review. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await auditSummary(id);
  if (!s) return Response.json({ error: 'Audit not found.' }, { status: 404 });
  const format = new URL(req.url).searchParams.get('format') ?? 'xlsx';
  const name = `${slug(s.audit.name)}-${new Date().toISOString().slice(0, 10)}`;
  const dl = (body: BodyInit, type: string, ext: string) => new Response(body, { headers: { 'content-type': type, 'content-disposition': `attachment; filename="${name}.${ext}"`, 'cache-control': 'no-store' } });
  if (format === 'jsonld') return dl(JSON.stringify(await jsonldExport(id), null, 2), 'application/json', 'jsonld.json');
  if (format === 'csv') return dl(await findingsCsv(id), 'text/csv; charset=utf-8', 'findings.csv');
  if (format === 'xlsx') return dl(new Uint8Array(await workbook(id)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'xlsx');
  return Response.json({ error: 'Use format=jsonld, csv or xlsx.' }, { status: 400 });
}
