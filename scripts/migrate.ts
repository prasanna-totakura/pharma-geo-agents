// Apply migrations to the database in DATABASE_URL (Neon) or the local PGlite store.
import path from 'node:path';

const url = process.env.DATABASE_URL?.trim();
if (url && /^postgres(ql)?:\/\//.test(url)) {
  const { neon } = await import('@neondatabase/serverless');
  const { drizzle } = await import('drizzle-orm/neon-http');
  const { migrate } = await import('drizzle-orm/neon-http/migrator');
  await migrate(drizzle(neon(url)), { migrationsFolder: path.join(process.cwd(), 'drizzle') });
  console.log('Migrations applied (Postgres from DATABASE_URL).');
} else {
  const { getDb } = await import('../lib/db');
  await getDb();
  console.log('Migrations applied (local PGlite in .data/pglite).');
}
process.exit(0); // the embedded database keeps the event loop open
