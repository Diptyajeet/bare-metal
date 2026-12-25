import { connection } from 'next/server';
import path from 'node:path';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import * as schema from './schema';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
const root = process.env['BM_WEB_ROOT'] ?? process.cwd();
export const DATA = process.env['BM_DATA'] ?? path.join(root, '.data');

/** Postgres when DATABASE_URL is set. Otherwise a real Postgres that runs inside this process and keeps its files in .data. */
export async function openDatabase(url = process.env['DATABASE_URL'], dir = path.join(DATA, 'db')): Promise<Db> {
  const migrationsFolder = path.join(root, 'drizzle');
  if (url) {
    const [{ drizzle }, { default: postgres }] = await Promise.all([import('drizzle-orm/postgres-js'), import('postgres')]);
    // migrations are run by "pnpm db:migrate" before a new version starts, not by every server
    return drizzle(postgres(url, { max: Number(process.env['DATABASE_POOL'] ?? 10), idle_timeout: 20 }), { schema }) as unknown as Db;
  }
  const [{ drizzle }, { migrate }, { PGlite }, { pg_trgm }, fs] = await Promise.all([import('drizzle-orm/pglite'), import('drizzle-orm/pglite/migrator'), import('@electric-sql/pglite'), import('@electric-sql/pglite/contrib/pg_trgm'), import('node:fs')]);
  if (!dir.startsWith('memory://')) fs.mkdirSync(dir, { recursive: true });
  const db = drizzle(await PGlite.create({ dataDir: dir, extensions: { pg_trgm } }), { schema });
  await migrate(db, { migrationsFolder });
  return db as unknown as Db;
}

const keep = globalThis as unknown as { bmDb?: Promise<Db> };
/** One connection for the whole process, also when the development server reloads code. */
export async function getDb(): Promise<Db> {
  // A page that needs the database is made when someone asks for it, never during the build. Several build workers
  // would otherwise open the same local database at once.
  if (process.env['NEXT_PHASE'] === 'phase-production-build') await connection();
  keep.bmDb ??= (async () => {
    const db = await openDatabase();
    const { seedIfEmpty } = await import('../content');
    await seedIfEmpty(db);
    return db;
  })();
  keep.bmDb.catch(() => { delete keep.bmDb; });
  return keep.bmDb;
}
