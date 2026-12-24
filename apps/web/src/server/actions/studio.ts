'use server';
import { partSchema, factSchema, slug, sourceSchema, vec3 } from '@bm/shared';
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { z } from 'zod';
import { atLeast, type Me } from '../auth';
import { manifest, publish, rollback } from '../content';
import type { Db, Tx } from '../db';
import * as t from '../db/schema';
import { drain } from '../outbox';
import { MAX_UPLOAD, storage } from '../storage';
import { makeToken } from '../tokens';
import { done, no, ok, run } from './run';

const audit = (tx: Db | Tx, me: Me, action: string, target: string, before: unknown, afterwards: unknown) => tx.insert(t.auditLog).values({ userId: me.id, actor: me.name, action, target, before, after: afterwards });
const fresh = () => revalidatePath('/studio', 'layout');
const P = partSchema.shape;

const partText = z.object({ slug, name: P.name, what: P.what, does: P.does, simple: P.simple, engineer: P.engineer, whyText: z.string().max(1500), whySource: z.string(), synonyms: z.string().max(600), links: z.string().max(1500) });
/** Any edit goes back to draft. Someone else has to approve it. */
export async function savePartText(raw: z.input<typeof partText>) {
  return run({ role: 'editor', name: 'studio.part', input: partText }, raw, async ({ db, me, input }) => {
    if (!!input.whyText.trim() !== !!input.whySource) return no('A reason needs its source, and a source needs its reason.');
    const list = (s: string) => [...new Set(s.split(',').map((x) => x.trim()).filter(Boolean))];
    const links = list(input.links);
    return db.transaction(async (tx) => {
      const [old] = await tx.select().from(t.part).where(eq(t.part.slug, input.slug)).for('update');
      if (!old) return no('Not found.');
      const real = links.length ? await tx.select({ slug: t.part.slug }).from(t.part).where(inArray(t.part.slug, links)) : [];
      const missing = links.filter((l) => !real.some((r) => r.slug === l));
      if (missing.length) return no(`These connected parts do not exist: ${missing.join(', ')}`);
      const next = { name: input.name, what: input.what, does: input.does, simple: input.simple, engineer: input.engineer, whyText: input.whyText.trim() || null, whySource: input.whySource || null, synonyms: list(input.synonyms) };
      await tx.update(t.part).set({ ...next, state: 'draft', updatedBy: me.id }).where(eq(t.part.slug, input.slug));
      await tx.delete(t.partLink).where(eq(t.partLink.from, input.slug));
      if (links.length) await tx.insert(t.partLink).values(links.map((to, position) => ({ from: input.slug, to, position })));
      await audit(tx, me, 'part.edit', input.slug, Object.fromEntries(Object.keys(next).map((k) => [k, old[k as keyof typeof old]])), { ...next, links });
      fresh();
      return done;
    });
  });
}
const placement = z.object({ slug, nodes: z.array(P.nodes.element).max(80), explode: vec3, view: z.object({ dir: vec3, zoom: z.number().min(0.3).max(12) }).nullable(), label: vec3.nullable() });
export async function savePlacement(raw: z.input<typeof placement>) {
  return run({ role: 'editor', name: 'studio.place', input: placement }, raw, async ({ db, me, input }) => {
    const unknown = input.nodes.filter((n) => !manifest.nodes[n]);
    if (unknown.length) return no(`The model has no object called ${unknown.join(', ')}.`);
    return db.transaction(async (tx) => {
      const [old] = await tx.select().from(t.partPlacement).where(and(eq(t.partPlacement.car, 'm4'), eq(t.partPlacement.part, input.slug))).for('update');
      if (!old) return no('Not found.');
      const before = await tx.select({ node: t.nodeBinding.node }).from(t.nodeBinding).where(eq(t.nodeBinding.part, input.slug));
      if (input.nodes.length) await tx.delete(t.nodeBinding).where(inArray(t.nodeBinding.node, input.nodes));
      await tx.delete(t.nodeBinding).where(eq(t.nodeBinding.part, input.slug));
      if (input.nodes.length) await tx.insert(t.nodeBinding).values(input.nodes.map((node, position) => ({ node, part: input.slug, position })));
      await tx.update(t.partPlacement).set({ explode: input.explode, label: input.label }).where(and(eq(t.partPlacement.car, 'm4'), eq(t.partPlacement.part, input.slug)));
      if (input.view) await tx.insert(t.cameraView).values({ part: input.slug, dir: input.view.dir, zoom: String(input.view.zoom) }).onConflictDoUpdate({ target: t.cameraView.part, set: { dir: input.view.dir, zoom: String(input.view.zoom) } });
      await tx.update(t.part).set({ state: 'draft', updatedBy: me.id }).where(eq(t.part.slug, input.slug));
      await audit(tx, me, 'part.place', input.slug, { nodes: before.map((n) => n.node), explode: old.explode }, input);
      fresh();
      return done;
    });
  });
}
const F = factSchema.shape;
const factInput = z.object({ id: z.string().max(60), part: slug, label: F.label, value: F.value, unit: z.enum(['', 'mm', 'bar', 'Nm', 'PS', 'kg', 'l', 'cm3', 'kmh', 'mch']), number: z.string().max(40), variant: z.string().min(2, 'Say which version this is for'), market: z.string().min(2, 'Say which market this is for'), year: z.string().regex(/^\d{4}/, 'Give a year'), note: z.string().max(300), sources: z.array(slug).min(1, 'A fact needs a source') });
export async function saveFact(raw: z.input<typeof factInput>) {
  return run({ role: 'editor', name: 'studio.fact', input: factInput }, raw, async ({ db, me, input }) => {
    const n = input.number.split(/[x×;]/).map((x) => Number(x.trim().replace(',', ''))).filter((x) => Number.isFinite(x) && x !== 0);
    if (input.unit && !n.length) return no('Give the plain number for the unit, for example 380.');
    const src = await db.select().from(t.source).where(inArray(t.source.id, input.sources));
    if (src.length !== input.sources.length) return no('One of the sources does not exist.');
    if (!src.some((s) => s.official) && new Set(src.map((s) => s.publisher)).size < 2) return no('Use one official source, or two independent ones.');
    return db.transaction(async (tx) => {
      const id = input.id || `${input.part}-${randomUUID().slice(0, 8)}`;
      const [old] = await tx.select().from(t.fact).where(eq(t.fact.id, id));
      if (input.id && !old) return no('Not found.');
      const row = { part: input.part, label: input.label, value: input.value, si: input.unit ? { n: n.slice(0, 2), unit: input.unit } : null, variant: input.variant, market: input.market, year: input.year, note: input.note || null, state: 'draft' as const, updatedBy: me.id };
      if (old) await tx.update(t.fact).set(row).where(eq(t.fact.id, id));
      else await tx.insert(t.fact).values({ id, position: 1000, ...row });
      await tx.delete(t.factSource).where(eq(t.factSource.fact, id));
      await tx.insert(t.factSource).values(input.sources.map((source) => ({ fact: id, source })));
      await audit(tx, me, old ? 'fact.edit' : 'fact.add', id, old ? { value: old.value, label: old.label } : null, { value: row.value, label: row.label, sources: input.sources });
      fresh();
      return done;
    });
  });
}
export async function removeFact(raw: { id: string }) {
  return run({ role: 'reviewer', name: 'studio.fact', input: z.object({ id: slug }) }, raw, async ({ db, me, input }) => db.transaction(async (tx) => {
    const [old] = await tx.delete(t.fact).where(eq(t.fact.id, input.id)).returning();
    if (!old) return no('Not found.');
    await audit(tx, me, 'fact.remove', input.id, old, null);
    fresh();
    return done;
  }));
}
export async function addSource(raw: { id: string; title: string; publisher: string; url: string; published: string; checked: string; official: boolean }) {
  return run({ role: 'editor', name: 'studio.source', input: sourceSchema }, raw, async ({ db, me, input }) => {
    const [row] = await db.insert(t.source).values(input).onConflictDoNothing().returning();
    if (!row) return no('A source with this short name exists already.');
    await audit(db, me, 'source.add', input.id, null, input);
    fresh();
    return done;
  });
}
const review = z.object({ kind: z.enum(['part', 'fact']), id: slug, to: z.enum(t.STATES) });
export async function setReviewState(raw: z.input<typeof review>) {
  return run({ role: 'editor', name: 'studio.review', input: review, max: 200 }, raw, async ({ db, me, input }) => {
    if (input.to === 'approved' && !atLeast(me.role, 'reviewer')) return no('Only a reviewer can approve.');
    const table = input.kind === 'part' ? t.part : t.fact;
    const key = input.kind === 'part' ? t.part.slug : t.fact.id;
    const [old] = await db.select({ state: table.state, by: table.updatedBy }).from(table).where(eq(key, input.id));
    if (!old) return no('Not found.');
    if (input.to === 'approved' && old.by === me.id && me.role !== 'owner') return no('Someone else has to approve your own change.');
    await db.update(table).set({ state: input.to }).where(eq(key, input.id));
    await audit(db, me, `${input.kind}.${input.to}`, input.id, { state: old.state }, { state: input.to });
    fresh();
    return done;
  });
}
export async function publishRelease(raw: { note: string }) {
  return run({ role: 'reviewer', name: 'studio.publish', max: 10, input: z.object({ note: z.string().trim().min(3, 'Write a few words about what changed').max(300) }) }, raw, async ({ db, me, input }) => {
    const r = await publish(db, input.note, me);
    after(() => drain(db));
    revalidatePath('/', 'layout');
    return ok(r);
  });
}
export async function rollbackRelease(raw: { id: number }) {
  return run({ role: 'owner', name: 'studio.publish', max: 10, input: z.object({ id: z.number().int().positive() }) }, raw, async ({ db, me, input }) => {
    if (!(await rollback(db, input.id, me))) return no('Not found.');
    after(() => drain(db));
    revalidatePath('/', 'layout');
    return done;
  });
}
export async function previewLink() {
  return run({ role: 'editor', name: 'studio.preview', input: z.undefined() }, undefined, async () => ok(`/api/preview?token=${encodeURIComponent(makeToken('preview', 'm4', 86400))}`));
}
export async function decideCorrection(raw: { id: string; accept: boolean; reply: string }) {
  return run({ role: 'editor', name: 'studio.correction', input: z.object({ id: z.uuid(), accept: z.boolean(), reply: z.string().max(1000) }) }, raw, async ({ db, me, input }) => {
    const [row] = await db.update(t.correction).set({ state: input.accept ? 'accepted' : 'declined', reply: input.reply || null, decidedBy: me.id }).where(and(eq(t.correction.id, input.id), eq(t.correction.state, 'open'))).returning({ part: t.correction.part });
    if (!row) return no('Not found, or already decided.');
    await audit(db, me, input.accept ? 'correction.accept' : 'correction.decline', row.part, null, { id: input.id, reply: input.reply });
    fresh();
    return done;
  });
}
export async function setRole(raw: { id: string; role: t.Role }) {
  return run({ role: 'owner', name: 'studio.role', input: z.object({ id: z.string().min(1).max(64), role: z.enum(t.ROLES) }) }, raw, async ({ db, me, input }) => db.transaction(async (tx) => {
    const [who] = await tx.select().from(t.user).where(eq(t.user.id, input.id)).for('update');
    if (!who) return no('Not found.');
    if (who.role === 'owner' && input.role !== 'owner' && (await tx.$count(t.user, and(eq(t.user.role, 'owner'), ne(t.user.id, who.id)))) === 0) return no('There must always be one owner.');
    await tx.update(t.user).set({ role: input.role }).where(eq(t.user.id, who.id));
    await audit(tx, me, 'person.role', who.name, { role: who.role }, { role: input.role });
    fresh();
    return done;
  }));
}
export async function startUpload(raw: { name: string; bytes: number }) {
  return run({ role: 'editor', name: 'studio.upload', max: 20, per: 3600, input: z.object({ name: z.string().trim().min(1).max(120), bytes: z.number().int().positive().max(MAX_UPLOAD, 'The file is larger than 40 MB') }) }, raw, async ({ db, me, input }) => {
    const key = randomUUID();
    await db.insert(t.upload).values({ key, name: input.name, maxBytes: input.bytes, userId: me.id });
    return ok({ key, url: storage().signUpload(key, input.bytes) });
  });
}
export async function finishUpload(raw: { key: string }) {
  return run({ role: 'editor', name: 'studio.upload', max: 40, per: 3600, input: z.object({ key: z.uuid() }) }, raw, async ({ db, me, input }) => {
    const changed = await db.transaction(async (tx) => {
      const [row] = await tx.update(t.upload).set({ state: 'checking' }).where(and(eq(t.upload.key, input.key), eq(t.upload.userId, me.id), eq(t.upload.state, 'waiting'))).returning({ name: t.upload.name });
      if (row) { await tx.insert(t.outbox).values({ kind: 'upload.done', payload: { key: input.key } }); await audit(tx, me, 'upload.add', row.name, null, { key: input.key }); }
      return !!row;
    });
    if (!changed) return no('Not found.');
    await drain(db);
    fresh();
    return done;
  });
}
