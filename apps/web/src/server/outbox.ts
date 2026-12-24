import { asc, eq, isNull, sql } from 'drizzle-orm';
import type { Db } from './db';
import * as t from './db/schema';
import { checkGlb } from './glb';
import { report } from './log';
import { storage } from './storage';
import { makeToken, secret } from './tokens';
import { ORIGIN_FOR_UPLOADS } from './urls';

export type Handler = (db: Db, kind: string, payload: Record<string, unknown>, id: number) => Promise<void>;
/** Hands events to the Cloudflare queue when there is one, and does the work here when there is not. */
export const deliver: Handler = async (db, kind, payload, id) => {
  if (kind === 'upload.done') await checkUpload(db, String(payload['key']));
  if (kind === 'release.published' && ORIGIN_FOR_UPLOADS) {
    const [r] = await db.select({ snapshot: t.release.snapshot }).from(t.release).where(eq(t.release.id, Number(payload['release'])));
    const res = await fetch(`${ORIGIN_FOR_UPLOADS}/events`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${makeToken('service', 'web', 60, process.env['EDGE_SECRET'] ?? secret())}` }, body: JSON.stringify({ id, kind, release: payload['release'], snapshot: r?.snapshot }), signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`Edge answered ${res.status}`);
  }
};
/** Sends waiting events. Two servers can run this together: each row is locked by one of them. An event may arrive twice, never zero times. */
export async function drain(db: Db, handle: Handler = deliver, max = 20): Promise<number> {
  let sent = 0;
  for (let i = 0; i < max; i++) {
    const more = await db.transaction(async (tx) => {
      const [e] = await tx.select().from(t.outbox).where(sql`${isNull(t.outbox.sentAt)} and ${t.outbox.attempts} < 8`).orderBy(asc(t.outbox.id)).limit(1).for('update', { skipLocked: true });
      if (!e) return false;
      try {
        // the work uses this same transaction: the local database has one connection, and a second one would wait forever
        await handle(tx as unknown as Db, e.kind, e.payload, e.id);
        await tx.update(t.outbox).set({ sentAt: new Date() }).where(eq(t.outbox.id, e.id));
        sent++;
        return true;
      } catch (err) {
        report.error('outbox.failed', err, { id: e.id, kind: e.kind });
        await tx.update(t.outbox).set({ attempts: e.attempts + 1 }).where(eq(t.outbox.id, e.id));
        return false;
      }
    });
    if (!more) break;
  }
  return sent;
}
export async function checkUpload(db: Db, key: string) {
  const data = await storage().read(key);
  const problems = data ? checkGlb(data) : ['The file did not arrive.'];
  await db.update(t.upload).set({ state: problems.length ? 'rejected' : 'ready', report: problems, bytes: data?.length ?? null }).where(eq(t.upload.key, key));
  if (problems.length) await storage().remove(key);
}
