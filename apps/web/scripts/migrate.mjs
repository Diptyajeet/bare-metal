// Brings a Postgres server up to date: DATABASE_URL=... pnpm db:migrate. The local database does this by itself.
import path from 'node:path';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

// a direct connection is safer for this than one through a pool
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) { console.error('Set DATABASE_URL first. For local work no command is needed.'); process.exit(1); }
const sql = postgres(url, { max: 1 });
await migrate(drizzle(sql), { migrationsFolder: path.resolve(import.meta.dirname, '../drizzle') });
await sql.end();
console.log('The database is up to date.');
