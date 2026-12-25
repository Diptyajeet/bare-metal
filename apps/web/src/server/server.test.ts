import { seed } from '@bm/content';
import { and, eq, isNull, sql } from 'drizzle-orm';
import path from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';

process.env['BM_WEB_ROOT'] = path.resolve(import.meta.dirname, '../..');
process.env['BETTER_AUTH_SECRET'] = 'test-secret-test-secret-test-secret-1234';
vi.mock('server-only', () => ({}));
const { openDatabase } = await import('./db');
const t = await import('./db/schema');
const c = await import('./content');
const g = await import('./garage');
const { allow } = await import('./limit');
const { searchRelease, fuse } = await import('./search');
const { drain } = await import('./outbox');
const { makeToken, readToken } = await import('./tokens');
const { checkGlb } = await import('./glb');

let db: Awaited<ReturnType<typeof openDatabase>>;
const ann = { id: 'ann', name: 'Ann' };
/** With TEST_DATABASE_URL these run against a real Postgres server, as they do in GitHub Actions. */
const PG = process.env['TEST_DATABASE_URL'];
beforeAll(async () => {
  db = await openDatabase(PG, 'memory://');
  if (PG) {
    const { migrate } = await import('drizzle-orm/postgres-js/migrator');
    await migrate(db as never, { migrationsFolder: path.join(process.env['BM_WEB_ROOT']!, 'drizzle') });
  }
  await c.seedIfEmpty(db);
  await db.insert(t.user).values([{ ...ann, email: 'ann@example.com' }, { id: 'ben', name: 'Ben', email: 'ben@example.com' }]).onConflictDoNothing();
}, 60000);

describe('accounts', () => {
  it('stay closed on a real server without a mail service', async () => {
    const { accountsOpen } = await import('./mail');
    vi.stubEnv('DATABASE_URL', ''); expect(accountsOpen()).toBe(true);
    vi.stubEnv('DATABASE_URL', 'postgres://x'); expect(accountsOpen()).toBe(false);
    vi.stubEnv('MAIL_URL', 'https://mail.test'); vi.stubEnv('MAIL_KEY', 'k'); expect(accountsOpen()).toBe(false);
    vi.stubEnv('MAIL_FROM', 'a@mail.test'); expect(accountsOpen()).toBe(true);
    vi.unstubAllEnvs();
  });
});
describe('releases', () => {
  it('store the content without losing anything', async () => {
    const clean = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown;
    const r = (await c.workingCopy(db)).release;
    const sort = (l: { id: string }[]) => [...l].sort((a, b) => a.id.localeCompare(b.id));
    expect(clean({ ...r, sources: sort(r.sources), facts: r.facts.map((f) => ({ ...f, sources: [...f.sources].sort() })) })).toEqual(clean({ ...seed, sources: sort(seed.sources), facts: seed.facts.map((f) => ({ ...f, sources: [...f.sources].sort() })) }));
  });
  it('never contain drafts: the published text stays until the new one is approved', async () => {
    const before = (await c.activeRelease(db))!;
    await db.update(t.part).set({ name: 'SECRET DRAFT', state: 'draft' }).where(eq(t.part.slug, 'pistons'));
    const { id, held } = await c.publish(db, 'test', ann);
    expect(held).toContain('pistons');
    const now = (await c.activeRelease(db))!;
    expect(now.id).toBe(id);
    expect(JSON.stringify(now.snapshot)).not.toContain('SECRET DRAFT');
    expect(now.snapshot.parts.find((p) => p.slug === 'pistons')).toEqual(before.snapshot.parts.find((p) => p.slug === 'pistons'));
    await db.update(t.part).set({ state: 'approved' }).where(eq(t.part.slug, 'pistons'));
    await c.publish(db, 'approved', ann);
    expect((await c.activeRelease(db))!.snapshot.parts.find((p) => p.slug === 'pistons')!.name).toBe('SECRET DRAFT');
    expect(await c.rollback(db, before.id, ann)).toBe(true);
    expect((await c.activeRelease(db))!.id).toBe(before.id);
    await db.update(t.part).set({ name: 'Pistons' }).where(eq(t.part.slug, 'pistons'));
  });
  it('refuse a broken version completely', async () => {
    const before = await c.activeRelease(db);
    const count = await db.$count(t.release);
    await db.delete(t.nodeBinding).where(eq(t.nodeBinding.part, 'sump'));
    await expect(c.publish(db, 'broken', ann)).rejects.toThrow(/sump/);
    expect((await c.activeRelease(db))!.id).toBe(before!.id);
    expect(await db.$count(t.release)).toBe(count);
    await db.insert(t.nodeBinding).values({ node: 'sump', part: 'sump', position: 0 });
  });
  it('keep exactly one active version when many people publish at once', async () => {
    const all = await Promise.all(Array.from({ length: 6 }, (_, i) => c.publish(db, `race ${i}`, ann)));
    expect(new Set(all.map((x) => x.id)).size).toBe(6);
    expect(await db.$count(t.release, eq(t.release.active, true))).toBe(1);
  });
  it('are written down in the audit log', async () => expect(await db.$count(t.auditLog, eq(t.auditLog.action, 'release.publish'))).toBeGreaterThan(6));
});

describe('private things', () => {
  it('look missing to everyone else', async () => {
    const item = (await g.addToGarage(db, 'ann', { kind: 'part', ref: 'pistons', name: 'Pistons', query: '' }))!;
    await g.setNote(db, 'ann', 'pistons', 'mine');
    expect(await g.removeFromGarage(db, 'ben', item.id)).toBe(false);
    expect(await g.listGarage(db, 'ben')).toEqual([]);
    expect(await g.getNote(db, 'ben', 'pistons')).toBe('');
    expect(await g.listGarage(db, 'ann')).toHaveLength(1);
  });
  it('can be taken home and are gone after deletion', async () => {
    const data = JSON.stringify(await g.exportUser(db, 'ann'));
    expect(data).toContain('mine');
    expect(data).not.toMatch(/password|secret/i);
    await db.delete(t.user).where(eq(t.user.id, 'ann'));
    expect(await db.$count(t.garageItem, eq(t.garageItem.userId, 'ann'))).toBe(0);
    expect(await db.$count(t.note, eq(t.note.userId, 'ann'))).toBe(0);
    // the history of the content stays, without the link to the person
    expect(await db.$count(t.auditLog, and(eq(t.auditLog.actor, 'Ann'), isNull(t.auditLog.userId)))).toBeGreaterThan(0);
    await db.insert(t.user).values({ ...ann, email: 'ann@example.com' });
  });
});

describe('limits', () => {
  it('let exactly the allowed number through when all arrive together', async () => {
    const r = await Promise.all(Array.from({ length: 30 }, () => allow(db, 'burst', 10, 60)));
    expect(r.filter(Boolean)).toHaveLength(10);
    expect(await allow(db, 'burst', 10, 60, Date.now() + 61000)).toBe(true);
  });
});

describe('search', () => {
  it('finds parts by meaning, other names and with mistakes', async () => {
    const id = (await c.activeRelease(db))!.id;
    const first = async (q: string) => (await searchRelease(db, id, q)).map((h) => h.slug);
    expect((await first('forced induction')).slice(0, 3)).toEqual(expect.arrayContaining(['turbo-front', 'turbo-rear']));
    expect(await first('turbocharger')).toEqual(expect.arrayContaining(['turbo-front', 'turbo-rear']));
    expect(await first('cranckshaft')).toContain('crankshaft');
    expect(await first('muffler')).toContain('silencer');
    expect(await first("'; drop table part; --")).toBeInstanceOf(Array);
    expect(await db.$count(t.part)).toBe(seed.parts.length);
  });
  it('joins ranked lists', () => expect(fuse([['a', 'b', 'c'], ['b', 'd']], (x) => x, 3)).toEqual(['b', 'a', 'd']));
});

describe('outbox', () => {
  it('sends every event, again after a failure, and once per event when two workers run', async () => {
    await drain(db, async () => {}, 100);
    await db.insert(t.outbox).values(Array.from({ length: 5 }, (_, i) => ({ kind: 'test', payload: { i } })));
    let fail = true;
    const seen: number[] = [];
    const work = async (_: unknown, __: string, p: Record<string, unknown>) => { if (fail) { fail = false; throw new Error('expected in this test'); } seen.push(p['i'] as number); };
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await drain(db, work);
    await Promise.all([drain(db, work), drain(db, work)]);
    await drain(db, work);
    expect(seen.sort()).toEqual([0, 1, 2, 3, 4]);
    expect(await db.$count(t.outbox, sql`sent_at is null`)).toBe(0);
  });
});

describe('signed links', () => {
  it('work only for their purpose, unchanged and in time', () => {
    const a = makeToken('preview', 'x', 60);
    expect(readToken(a, 'preview')).toBe('x');
    expect(readToken(a, 'upload')).toBeNull();
    expect(readToken(`${a.slice(0, -2)}AA`, 'preview')).toBeNull();
    expect(readToken(makeToken('preview', 'x', -1), 'preview')).toBeNull();
    expect(readToken('nonsense', 'preview')).toBeNull();
  });
});

describe('uploaded models', () => {
  const glb = (doc: object) => {
    let j = JSON.stringify(doc); while (j.length % 4) j += ' ';
    const b = new Uint8Array(20 + j.length); const v = new DataView(b.buffer);
    v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, b.length, true); v.setUint32(12, j.length, true); v.setUint32(16, 0x4e4f534a, true); b.set(new TextEncoder().encode(j), 20);
    return b;
  };
  it('are judged by their bytes', () => {
    expect(checkGlb(glb({ nodes: [{ name: 'piston.1', mesh: 0 }] }))).toEqual([]);
    expect(checkGlb(new TextEncoder().encode('<html>pretending to be a model</html>'))[0]).toContain('not a GLB');
    expect(checkGlb(glb({ nodes: [{ name: 'Bad Name', mesh: 0 }] }))[0]).toContain('Bad Name');
    expect(checkGlb(glb({ nodes: [{ name: 'a', mesh: 0 }], images: [{ uri: 'https://example.com/x.png' }] }))[0]).toContain('other files');
  });
});
