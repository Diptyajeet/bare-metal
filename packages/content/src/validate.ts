import { releaseSchema, type Release } from '@bm/shared';

export type NodeInfo = { pkg: string; pivot: number[]; min: number[]; max: number[]; tris: number; count: number; mat: string; /** Comes from a bought model. */ licensed?: boolean };
export type Manifest = { packages: Record<string, { file: string; bytes: number; tris: number }>; nodes: Record<string, NodeInfo> };

/** Everything that would make a published page wrong or empty. An empty list means the release may go out. */
export function validateRelease(input: Release, manifest: Manifest): string[] {
  const parsed = releaseSchema.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  const r = parsed.data;
  const out: string[] = [];
  const dup = (list: string[], what: string) => list.filter((x, i) => list.indexOf(x) !== i).forEach((x) => out.push(`${what} "${x}" appears twice`));
  const partIds = new Set(r.parts.map((p) => p.slug));
  const systems = new Set(r.systems.map((s) => s.slug));
  const sources = new Map(r.sources.map((s) => [s.id, s]));
  dup([...r.parts.map((p) => p.slug), ...r.systems.map((s) => s.slug), ...r.parts.flatMap((p) => p.oldSlugs ?? [])], 'address');
  dup(r.facts.map((f) => f.id), 'fact');
  dup(r.parts.flatMap((p) => p.nodes), 'model object');
  for (const p of r.parts) {
    if (!systems.has(p.system)) out.push(`${p.slug}: unknown system "${p.system}"`);
    if (p.parent && !partIds.has(p.parent)) out.push(`${p.slug}: unknown parent "${p.parent}"`);
    if (!p.nodes.length) out.push(`${p.slug}: no 3D object`);
    for (const n of p.nodes) if (!manifest.nodes[n]) out.push(`${p.slug}: model object "${n}" does not exist`);
    for (const l of p.links) if (!partIds.has(l)) out.push(`${p.slug}: link to unknown part "${l}"`);
    for (const s of [p.why?.source, ...(p.materials ?? []).map((m) => m.source)]) if (s && !sources.has(s)) out.push(`${p.slug}: unknown source "${s}"`);
  }
  for (const f of r.facts) {
    if (!partIds.has(f.part) && !systems.has(f.part) && f.part !== 'car') out.push(`fact ${f.id}: unknown part "${f.part}"`);
    const src = f.sources.map((s) => sources.get(s));
    if (src.some((s) => !s)) out.push(`fact ${f.id}: unknown source`);
    if (!src.some((s) => s?.official) && new Set(src.map((s) => s?.publisher)).size < 2) out.push(`fact ${f.id}: needs one official source or two independent ones`);
  }
  for (const t of r.tours) t.steps.forEach((s, i) => s.part && !partIds.has(s.part) && out.push(`tour ${t.slug} step ${i + 1}: unknown part "${s.part}"`));
  const bound = new Set(r.parts.flatMap((p) => p.nodes));
  for (const n of Object.keys(manifest.nodes)) if (!bound.has(n)) out.push(`model object "${n}" belongs to no part`);
  return out;
}
