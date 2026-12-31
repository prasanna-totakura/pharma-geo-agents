// Loads the fictional fixture site (SAMPLE DATA: "Cardivex" by "Velora Pharma") into the local database
// as a clearly labelled sample audit, so the UI can be tried without crawling a live site.
// The fixture runs on loopback, which the production crawler always blocks; only this script opts in.
import { startFixtureSite } from '../tests/helpers/fixtureServer';
import { crawlPage } from '../lib/crawl/page';
import { loadRobots } from '../lib/crawl/robots';
import { createAudit, storePage } from '../lib/server/store';
import { finalize } from '../lib/audit/run';
import { getDb, schema } from '../lib/db';
import { eq } from 'drizzle-orm';

const site = await startFixtureSite();
const o = { allowPrivateForTests: true };
const home = await crawlPage(`${site.origin}/`, site.origin, {}, o);
if (!home.ok) throw new Error(home.reason);
const profile = { brand: home.page.detectedBrand, molecule: home.page.evidence['Drug.nonProprietaryName']?.value, organisation: 'Velora Pharma Inc.' };
const SAMPLE_NAME = 'SAMPLE · Cardivex (fictional site)';
const db0 = await getDb();
// --if-missing (used by the Vercel build): keep an existing sample so demo decisions survive redeploys.
if (process.argv.includes('--if-missing') && (await db0.select({ id: schema.audits.id }).from(schema.audits).where(eq(schema.audits.name, SAMPLE_NAME))).length) {
  console.log('Sample audit already present; not reloaded.');
  await site.close();
  process.exit(0);
}
await db0.delete(schema.audits).where(eq(schema.audits.name, SAMPLE_NAME)); // re-seed replaces the sample
const audit = await createAudit({ name: SAMPLE_NAME, startUrl: 'https://www.cardivex-sample.example/', mode: 'list', urls: [], profile });
const robots = await loadRobots(site.origin, o);
const db = await getDb();
let n = 0;
for (const p of ['/', '/safety', '/faq', '/savings', '/hcp/dosing', '/private/secret', '/login']) {
  const url = `${site.origin}${p}`;
  if (!(await robots.isAllowed(url))) { await db.insert(schema.auditUrls).values({ auditId: audit.id, url, position: n++, state: 'skipped', reason: 'Disallowed by robots.txt' }); continue; }
  const r = await crawlPage(url, site.origin, profile, o);
  if (!r.ok) { await db.insert(schema.auditUrls).values({ auditId: audit.id, url, position: n++, state: 'skipped', reason: r.reason }); continue; }
  // Present the sample under a fictional public origin, not the loopback address.
  const rewrite = (s: string) => s.split(site.origin).join('https://www.cardivex-sample.example');
  const page = JSON.parse(rewrite(JSON.stringify(r.page)));
  await storePage(audit.id, 'https://www.cardivex-sample.example', page, profile);
  await db.insert(schema.auditUrls).values({ auditId: audit.id, url: rewrite(url), position: n++, state: 'done', attemptedAt: new Date() });
}
await db.update(schema.audits).set({ robotsNote: robots.note, origin: 'https://www.cardivex-sample.example' }).where(eq(schema.audits.id, audit.id));
await finalize(audit.id); // site-wide re-validation + schema health
await db.update(schema.audits).set({ status: 'review', updatedAt: new Date() }).where(eq(schema.audits.id, audit.id));
await site.close();
console.log(`Sample audit loaded: ${audit.id} (${n} URLs). Label: SAMPLE DATA.`);
process.exit(0);
