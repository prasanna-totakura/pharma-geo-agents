// Maker → checker for one stored page (Part E). Server only.
import { and, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { envFor } from '@/lib/schema/coverage';
import { fixLoop } from '@/lib/schema/checker';
import type { PageContext } from '@/lib/schema/types';
import { siteScopeOf } from './store';

/** "Type.prop" values whose MLR approval is recorded on this page (approved findings). */
export async function approvalsOf(pageId: string): Promise<Set<string>> {
  const db = await getDb();
  const rows = await db.select({ path: schema.findings.path }).from(schema.findings)
    .where(and(eq(schema.findings.pageId, pageId), eq(schema.findings.state, 'mlr_approved')));
  return new Set(rows.map((r) => r.path));
}

/** Check a draft (generated or saved) with the page's site type, scope and recorded approvals; remove what is Blocked and removable. */
export async function checkDraft(pageId: string, ctx: PageContext, json: string, existing: string) {
  const env = envFor(ctx, existing, await siteScopeOf(pageId));
  return fixLoop(json, ctx, { env, approved: await approvalsOf(pageId) });
}
