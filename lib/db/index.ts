// DB client. DATABASE_URL decides the driver:
//   unset              -> embedded Postgres (PGlite) in ./.data/pglite (local demo, nothing to install)
//   memory://          -> in-memory PGlite (tests)
//   postgres(ql)://... -> Neon serverless HTTP driver (Vercel)
// Never log DATABASE_URL.
import * as schema from './schema';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import path from 'node:path';

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;
export { schema };

const g = globalThis as unknown as { __schemaDb?: Promise<DB> };

async function open(): Promise<DB> {
  const url = process.env.DATABASE_URL?.trim();
  if (url && /^postgres(ql)?:\/\//.test(url)) {
    const { neon } = await import('@neondatabase/serverless');
    const { drizzle } = await import('drizzle-orm/neon-http');
    return drizzle(neon(url), { schema }) as unknown as DB;
  }
  // Hosted (Vercel) has no writable disk for the embedded database: a Postgres URL is required there.
  if (process.env.VERCEL && url !== 'memory://') throw new Error('DATABASE_URL is not set. Connect the Neon database to this Vercel project (Storage tab) and redeploy.');
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  const dir = url === 'memory://' ? undefined : path.join(process.cwd(), '.data', 'pglite');
  if (dir) (await import('node:fs')).mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle') });
  return db as unknown as DB;
}

export function getDb(): Promise<DB> {
  if (!g.__schemaDb) g.__schemaDb = open().catch((e) => { g.__schemaDb = undefined; throw e; });
  return g.__schemaDb;
}

/** Tests only: start from a fresh in-memory database. */
export function resetDbForTests() { g.__schemaDb = undefined; }
