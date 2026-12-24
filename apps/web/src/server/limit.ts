import { sql } from 'drizzle-orm';
import type { Db } from './db';
import { rateLimit } from './db/schema';

/** Counts in the database in one step, so many requests at the same moment cannot slip past the limit. */
export async function allow(db: Db, key: string, max: number, seconds: number, now = Date.now()): Promise<boolean> {
  const from = now - seconds * 1000;
  const [r] = await db.insert(rateLimit).values({ id: key, key, count: 1, lastRequest: now }).onConflictDoUpdate({
    target: rateLimit.key,
    set: { count: sql`case when ${rateLimit.lastRequest} < ${from} then 1 else ${rateLimit.count} + 1 end`, lastRequest: sql`case when ${rateLimit.lastRequest} < ${from} then ${now} else ${rateLimit.lastRequest} end` },
  }).returning({ count: rateLimit.count });
  return r!.count <= max;
}
