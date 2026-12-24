import { seed, validateRelease, type Manifest } from '@bm/content';
import manifestJson from '@bm/content/manifest' with { type: 'json' };
import type { Fact, Part, Release } from '@bm/shared';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import type { Db, Tx } from './db';
import * as t from './db/schema';

export const manifest = manifestJson as Manifest;
const CAR = 'm4';

/** Writes the content that ships with the repository into an empty database, and publishes it as release 1. */
export async function seedIfEmpty(db: Db, content: Release = seed) {
  if ((await db.select({ slug: t.car.slug }).from(t.car).limit(1)).length) return false;
  await db.transaction(async (tx) => {
    // two servers starting together must not both write it
    await tx.execute(sql`select pg_advisory_xact_lock(4242)`);
    if ((await tx.select({ slug: t.car.slug }).from(t.car).limit(1)).length) return;
    const { car } = content;
    await tx.insert(t.engine).values({ slug: 's58', name: 'S58', layout: 'Inline six, two turbochargers' });
    await tx.insert(t.engineTune).values({ slug: 's58-m4-competition', engine: 's58', name: 'M4 Competition' });
    await tx.insert(t.car).values({ slug: car.slug, name: car.name, short: car.short, code: car.code });
    await tx.insert(t.carVariant).values([{ slug: 'm4-rwd', car: car.slug, name: car.variant, engineTune: 's58-m4-competition', main: true }, { slug: 'm4-xdrive', car: car.slug, name: 'All-wheel drive, 2021', engineTune: 's58-m4-competition' }]);
    await tx.insert(t.source).values(content.sources);
    await tx.insert(t.system).values(content.systems.map((s, position) => ({ ...s, position })));
    await tx.insert(t.part).values(content.parts.map((p) => ({ slug: p.slug, name: p.name, what: p.what, does: p.does, simple: p.simple, engineer: p.engineer, whyText: p.why?.text ?? null, whySource: p.why?.source ?? null, synonyms: p.synonyms, materials: p.materials ?? null, oldSlugs: p.oldSlugs ?? [] })));
    await tx.insert(t.partPlacement).values(content.parts.map((p, position) => ({ car: car.slug, part: p.slug, system: p.system, parent: p.parent ?? null, position, explode: p.explode, geometry: p.geometry, variant: p.variant ?? null, label: p.label ?? null })));
    await tx.insert(t.partLink).values(content.parts.flatMap((p) => p.links.map((to, position) => ({ from: p.slug, to, position }))));
    await tx.insert(t.nodeBinding).values(content.parts.flatMap((p) => p.nodes.map((node, position) => ({ node, part: p.slug, position }))));
    await tx.insert(t.cameraView).values(content.parts.filter((p) => p.view).map((p) => ({ part: p.slug, dir: p.view!.dir, zoom: String(p.view!.zoom) })));
    await tx.insert(t.fact).values(content.facts.map((f, position) => ({ id: f.id, part: f.part, label: f.label, value: f.value, si: f.si ?? null, variant: f.variant, market: f.market, year: f.year, note: f.note ?? null, position })));
    await tx.insert(t.factSource).values(content.facts.flatMap((f) => f.sources.map((source) => ({ fact: f.id, source }))));
    await tx.insert(t.modelPackage).values(Object.entries(manifest.packages).map(([name, p]) => ({ name, file: p.file, bytes: p.bytes, triangles: Math.round(p.tris) })));
    await tx.insert(t.tour).values(content.tours.map((x, position) => ({ slug: x.slug, name: x.name, summary: x.summary, position })));
    await tx.insert(t.tourStep).values(content.tours.flatMap((x) => x.steps.map((step, position) => ({ tour: x.slug, position, step }))));
    await writeRelease(tx, content, 'First release, from the repository', null);
  });
  return true;
}

export type Working = { release: Release; states: { parts: Map<string, t.ReviewState>; facts: Map<string, t.ReviewState> } };
/** Everything as it stands in the studio now, drafts included. */
export async function workingCopy(db: Db | Tx): Promise<Working> {
  const [car] = await db.select().from(t.car).where(eq(t.car.slug, CAR));
  const [variant] = await db.select().from(t.carVariant).where(and(eq(t.carVariant.car, CAR), eq(t.carVariant.main, true)));
  const systems = await db.select().from(t.system).orderBy(asc(t.system.position));
  const parts = await db.select().from(t.part).innerJoin(t.partPlacement, and(eq(t.partPlacement.part, t.part.slug), eq(t.partPlacement.car, CAR))).orderBy(asc(t.partPlacement.position));
  const links = await db.select().from(t.partLink).orderBy(asc(t.partLink.position));
  const nodes = await db.select().from(t.nodeBinding).orderBy(asc(t.nodeBinding.position));
  const views = await db.select().from(t.cameraView);
  const facts = await db.select().from(t.fact).orderBy(asc(t.fact.position));
  const factSources = await db.select().from(t.factSource);
  const sources = await db.select().from(t.source);
  const tours = await db.select().from(t.tour).orderBy(asc(t.tour.position));
  const steps = await db.select().from(t.tourStep).orderBy(asc(t.tourStep.position));
  const drop = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
  return {
    release: {
      car: { slug: car!.slug, name: car!.name, short: car!.short, code: car!.code, variant: variant?.name ?? '' },
      systems: systems.map((s) => ({ slug: s.slug, name: s.name, summary: s.summary, packages: s.packages, flows: s.flows, explode: s.explode })),
      parts: parts.map(({ part: p, part_placement: at }): Part => {
        const view = views.find((v) => v.part === p.slug);
        return drop({
          slug: p.slug, name: p.name, system: at.system, parent: at.parent ?? undefined, nodes: nodes.filter((n) => n.part === p.slug).map((n) => n.node), what: p.what, does: p.does, simple: p.simple, engineer: p.engineer,
          why: p.whyText && p.whySource ? { text: p.whyText, source: p.whySource } : undefined, links: links.filter((l) => l.from === p.slug).map((l) => l.to), synonyms: p.synonyms, explode: at.explode, view: view && { dir: view.dir, zoom: Number(view.zoom) },
          geometry: at.geometry, variant: at.variant ?? undefined, label: at.label ?? undefined, materials: p.materials ?? undefined, oldSlugs: p.oldSlugs.length ? p.oldSlugs : undefined,
        });
      }),
      facts: facts.map((f): Fact => drop({ id: f.id, part: f.part, label: f.label, value: f.value, si: f.si ?? undefined, variant: f.variant, market: f.market, year: f.year, sources: factSources.filter((s) => s.fact === f.id).map((s) => s.source), note: f.note ?? undefined })),
      sources,
      tours: tours.map((x) => ({ slug: x.slug, name: x.name, summary: x.summary, steps: steps.filter((s) => s.tour === x.slug).map((s) => s.step) })),
    },
    states: { parts: new Map(parts.map((p) => [p.part.slug, p.part.state])), facts: new Map(facts.map((f) => [f.id, f.state])) },
  };
}

/** Unapproved work never goes out: the last published version is used in its place, or nothing if there is none. */
export function publishable({ release, states }: Working, last: Release | null): { release: Release; held: string[] } {
  const held: string[] = [];
  const settle = <T>(list: T[], id: (x: T) => string, state: Map<string, t.ReviewState>, old: T[]) => list.flatMap((x) => {
    if (state.get(id(x)) === 'approved') return [x];
    held.push(id(x));
    return old.filter((o) => id(o) === id(x));
  });
  const parts = settle(release.parts, (p) => p.slug, states.parts, last?.parts ?? []);
  const known = new Set(parts.map((p) => p.slug));
  return {
    held,
    release: { ...release, parts: parts.map((p) => ({ ...p, links: p.links.filter((l) => known.has(l)) })), facts: settle(release.facts, (f) => f.id, states.facts, last?.facts ?? []).filter((f) => known.has(f.part) || f.part === 'car' || release.systems.some((s) => s.slug === f.part)) },
  };
}

export async function writeRelease(tx: Tx, snapshot: Release, note: string, by: string | null) {
  const problems = validateRelease(snapshot, manifest);
  if (problems.length) throw new Problems(problems);
  await tx.update(t.release).set({ active: false }).where(eq(t.release.active, true));
  const [row] = await tx.insert(t.release).values({ snapshot, note, publishedBy: by, active: true }).returning({ id: t.release.id });
  const id = row!.id;
  const names = new Map(snapshot.parts.map((p) => [p.slug, p.name]));
  await tx.insert(t.searchDoc).values([
    ...snapshot.systems.map((s) => ({ release: id, kind: 'system', slug: s.slug, title: s.name, detail: s.summary, words: '', body: '' })),
    ...snapshot.parts.map((p) => ({ release: id, kind: 'part', slug: p.slug, title: p.name, detail: p.what, words: p.synonyms.join(', '), body: `${p.what} ${p.does} ${p.simple} ${p.engineer}` })),
    ...snapshot.tours.map((x) => ({ release: id, kind: 'tour', slug: x.slug, title: x.name, detail: x.summary, words: '', body: x.steps.map((s) => `${s.title} ${s.text}`).join(' ') })),
    ...snapshot.facts.map((f) => ({ release: id, kind: 'fact', slug: f.part, title: `${f.label}: ${f.value}`, detail: names.get(f.part) ?? 'The whole car', words: '', body: '' })),
  ]);
  await tx.insert(t.outbox).values({ kind: 'release.published', payload: { release: id } });
  return id;
}
export class Problems extends Error { constructor(readonly list: string[]) { super(list.slice(0, 5).join('; ')); this.name = 'Problems'; } }

export async function activeRelease(db: Db | Tx) {
  const [r] = await db.select({ id: t.release.id, snapshot: t.release.snapshot }).from(t.release).where(eq(t.release.active, true)).limit(1);
  return r ?? null;
}
/** The whole new version appears at once, or nothing changes. */
export async function publish(db: Db, note: string, by: { id: string; name: string }) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(4243)`);
    const last = await activeRelease(tx);
    const { release, held } = publishable(await workingCopy(tx), last?.snapshot ?? null);
    const id = await writeRelease(tx, release, note, by.id);
    await tx.insert(t.auditLog).values({ userId: by.id, actor: by.name, action: 'release.publish', target: `release ${id}`, before: last && { release: last.id }, after: { release: id, note, held } });
    return { id, held };
  });
}
export async function rollback(db: Db, id: number, by: { id: string; name: string }) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(4243)`);
    const last = await activeRelease(tx);
    const [to] = await tx.select({ id: t.release.id }).from(t.release).where(eq(t.release.id, id));
    if (!to) return false;
    await tx.update(t.release).set({ active: false }).where(eq(t.release.active, true));
    await tx.update(t.release).set({ active: true }).where(eq(t.release.id, id));
    await tx.insert(t.outbox).values({ kind: 'release.published', payload: { release: id } });
    await tx.insert(t.auditLog).values({ userId: by.id, actor: by.name, action: 'release.rollback', target: `release ${id}`, before: last && { release: last.id }, after: { release: id } });
    return true;
  });
}
export const listReleases = (db: Db) => db.select({ id: t.release.id, note: t.release.note, active: t.release.active, createdAt: t.release.createdAt, by: t.user.name }).from(t.release).leftJoin(t.user, eq(t.user.id, t.release.publishedBy)).orderBy(desc(t.release.id)).limit(100);
