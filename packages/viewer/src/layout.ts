import type { Manifest } from '@bm/content';
import type { Part, Release, Vec3 } from '@bm/shared';
import type { View } from './state.ts';

export type Slot = { id: number; node: string; index: number; pkg: string; part: string; system: string; side: -1 | 0 | 1; pivot: Vec3; min: Vec3; max: Vec3 };
/** Pattern drawn over each confirmed material, so colour is never the only sign. */
export const MATERIAL_PATTERN = { aluminium: 1, steel: 2, carbon: 3, iron: 2, ceramic: 1 } as const;
export type Target = { pattern: number; offset: Vec3; solid: number; ghost: number; dim: number; glow: number; cut: number; tint: number | null };

/** Colours of the structure view. Each is always shown with its name and a pattern. */
export const MATERIAL_TINT = { aluminium: 0x7fb0bf, steel: 0xd08a4a, carbon: 0x8f8a80, iron: 0x9a5a45, ceramic: 0xd8cfae } as const;
/** Moving parts stay whole when the rest is cut open. */
const WHOLE = new Set(['crankshaft', 'conrods', 'pistons', 'valves', 'camshafts', 'followers', 'vanos', 'timing-drive', 'injectors', 'spark-plugs', 'gearsets', 'driveshaft', 'half-shafts', 'vibration-damper', 'flywheel']);
/** How far left and right copies move outwards, by part. */
const SPREAD: Record<string, number> = {
  wheels: 0.95, doors: 0.7, wings: 0.5, 'rear-panels': 0.45, headlamps: 0.12, taillamps: 0.1, 'air-curtains': 0.12, underbody: 0.25, bumpers: 0.1, glass: 0.2,
  'front-axle': 0.12, 'rear-axle': 0.12, 'front-knuckle': 0.26, 'rear-knuckle': 0.26, dampers: 0.16, springs: 0.16, 'half-shafts': 0.12,
  'front-discs': 0.5, 'rear-discs': 0.5, 'front-calipers': 0.68, 'rear-calipers': 0.68, 'front-seats': 0.12, 'radiators-side': 0.2,
};
/** Panels that only shape the car: glassy in X-ray. */
const SKIN = new Set(['body', 'aero']);
const SKIN_IN_FOCUS: Record<string, string[]> = { aero: ['bumpers', 'roof'], 'air-exhaust': ['turbo-front', 'turbo-rear', 'wastegates'], cooling: ['water-pump', 'electric-water-pump', 'charge-cooler'], suspension: ['strut-braces'], brakes: ['brake-ducts', 'pedals'] };
/** Pipes and housings turn to glass while something flows through them. */
export const CARRIERS = new Set(['intake-pipes', 'charge-pipes', 'air-filter', 'intake-manifold', 'exhaust-manifolds', 'front-pipes', 'exhaust-pipes', 'silencer', 'particulate-filters', 'catalysts', 'coolant-hoses', 'charge-cooler', 'expansion-tank', 'throttle']);

/** Parts hidden inside others. Choosing one turns its surroundings to glass. */
export const INTERNAL = new Set(['crankshaft', 'main-bearings', 'conrods', 'pistons', 'bore-coating', 'head-gasket', 'valves', 'camshafts', 'followers', 'vanos', 'valvetronic', 'timing-drive', 'injectors', 'spark-plugs', 'oil-pump', 'oil-pickups', 'water-pump', 'gearsets', 'gearbox-clutches', 'm-differential', 'throttle', 'frame', 'body-rails', 'crash-structure', 'fuel-tank', 'belts', 'airbags', 'wiring', 'engine-mounts', 'flywheel', 'exhaust-flaps', 'pedals']);

/** With everything shut, nobody can see these, so they are not drawn. */
const HIDDEN_WHEN_CLOSED = new Set(['engine', 'cooling', 'exhaust', 'drivetrain', 'suspension', 'structure', 'electronics']);

export function buildSlots(release: Pick<Release, 'parts'>, manifest: Manifest): Slot[] {
  const owner = new Map(release.parts.flatMap((p) => p.nodes.map((n) => [n, p] as const)));
  const slots: Slot[] = [];
  for (const [node, m] of Object.entries(manifest.nodes)) {
    const p = owner.get(node);
    for (let i = 0; i < m.count; i++) {
      const side = /_(l|fl|rl)$/.test(node) ? 1 : /_(r|fr|rr)$/.test(node) ? -1 : 0;
      slots.push({ id: slots.length, node, index: i, pkg: m.pkg, part: p?.slug ?? '', system: p?.system ?? '', side, pivot: m.pivot as Vec3, min: m.min as Vec3, max: m.max as Vec3 });
    }
  }
  return slots;
}

/** True when a part belongs to what the visitor is looking at now. */
export function inFocus(sys: string | null, s: Pick<Slot, 'system' | 'pkg' | 'part'>) {
  if (!sys) return true;
  return s.system === sys || (sys === 'engine' && s.pkg === 'engine') || !!SKIN_IN_FOCUS[sys]?.includes(s.part);
}

export type Layout = (view: View) => Target[];
export function createLayout(release: Release, slots: Slot[]): Layout {
  const parts = new Map(release.parts.map((p) => [p.slug, p]));
  const systems = new Map(release.systems.map((s) => [s.slug, s]));
  const chain = (p: Part | undefined): Vec3 => {
    const o: Vec3 = [0, 0, 0];
    for (let n = p, i = 0; n && i < 4; n = n.parent ? parts.get(n.parent) : undefined, i++) for (let k = 0; k < 3; k++) o[k]! += n.explode[k]!;
    return o;
  };
  const moves = slots.map((s) => {
    const o = chain(parts.get(s.part));
    o[2] += s.side * (SPREAD[s.part] ?? 0);
    return { part: o, system: systems.get(s.system)?.explode ?? [0, 0, 0] };
  });
  return (v) => {
    const alone = v.sys === 'engine' || ((v.explode > 0.02 || v.cut) && !!v.sys);
    const seeThrough = v.flow || v.run;
    return slots.map((s, i): Target => {
      const p = parts.get(s.part);
      const m = moves[i]!;
      const focus = inFocus(v.sys, s);
      const offset: Vec3 = [0, 0, 0];
      const lift = v.sys === 'engine' && s.pkg === 'engine' ? 0.22 : 0;
      const e = v.explode;
      for (let k = 0; k < 3; k++) offset[k] = e * (m.part[k]! * (v.sys ? 1 : 0.8) + (v.sys ? 0 : m.system[k]!)) + 0;
      offset[1]! += lift;
      const t: Target = { offset, solid: 1, ghost: 0, dim: 0, glow: 0, pattern: 0, cut: WHOLE.has(s.part) ? 0 : 1, tint: null };
      const vanish = () => { t.solid = 0; t.ghost = 0; };
      const glass = (g: number) => { t.solid = 0; t.ghost = g; };
      if ((p?.variant === 'xdrive' && !v.xdrive && v.part !== s.part) || v.hide.includes(s.part)) { vanish(); return t; }
      if (!v.sys && v.look === 'studio' && v.explode < 0.02 && !v.cut && !v.part && HIDDEN_WHEN_CLOSED.has(s.pkg) && !(v.bonnet && s.pkg !== 'drivetrain') && !v.boot && !v.doors) { vanish(); return t; }
      if (v.sys) {
        if (!focus) {
          if (alone) vanish();
          else glass(SKIN.has(s.system) ? 0.32 : 0.08);
        } else if (v.sys === 'aero' && s.system !== 'aero') t.dim = 0.5;
        // polished metal is nearly black in a dark room, so the system on show gets some light of its own
        else if (!alone && v.look === 'studio' && !v.part) t.glow = 0.55;
      } else if (v.look !== 'studio' && SKIN.has(s.system) && s.pkg === 'body' && s.part !== 'wheels') glass(0.62);
      if (focus && seeThrough && CARRIERS.has(s.part) && t.solid) glass(0.85);
      if (focus && v.look === 'xray' && v.sys && t.solid && s.part !== v.part) glass(0.75);
      if (v.look === 'structure' && (focus || !v.sys)) {
        const known = p?.materials?.[0];
        if (known) { t.solid = 1; t.ghost = 0; t.tint = MATERIAL_TINT[known.name]; t.pattern = MATERIAL_PATTERN[known.name]; }
        else if (s.pkg === 'structure') t.dim = 0.35;
        else if (!v.sys) glass(SKIN.has(s.system) ? 0.4 : 0.09);
        else if (t.solid) t.dim = 0.6;
      }
      if (v.part && v.sys) {
        if (s.part === v.part) {
          t.solid = 1; t.ghost = 0; t.dim = 0; t.glow = 1;
          // among separated parts, the chosen one also comes towards the visitor
          const d = p?.view?.dir;
          if (d && !s.side && e > 0.25) { const f = (0.3 * Math.min(1, (e - 0.25) * 2.5)) / Math.hypot(...d); for (let k = 0; k < 3; k++) t.offset[k]! += d[k]! * f; }
        } else if (t.solid) {
          if (!v.cut && v.explode < 0.25) glass(s.system === v.sys || s.pkg === 'engine' ? 0.42 : 0.25);
          else t.dim = Math.max(t.dim, v.run ? 0.25 : 0.86);
        }
      } else if (v.part) {
        if (s.part === v.part) { t.solid = 1; t.ghost = 0; t.dim = 0; t.glow = 1; } else if (v.look !== 'studio') t.dim = 0.6;
      }
      return t;
    });
  };
}

/** Packages that must be loaded before this view is complete. */
export function neededPackages(v: View): string[] {
  const need = new Set(['body', 'brakes', 'cabin']);
  const all = ['engine', 'cooling', 'exhaust', 'drivetrain', 'suspension', 'structure', 'electronics'];
  if (v.look !== 'studio' || v.explode > 0 || v.cut || (v.sys && v.sys !== 'engine')) all.forEach((p) => need.add(p));
  if (v.bonnet || v.sys === 'engine') ['engine', 'cooling', 'structure'].forEach((p) => need.add(p));
  if (v.boot) need.add('structure').add('electronics');
  return [...need];
}

/** Box around the chosen part, or the parts in focus, including where they move to. */
export function boundsOf(slots: Slot[], targets: Target[], pick: (s: Slot, t: Target) => boolean) {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  slots.forEach((s, i) => {
    const t = targets[i]!;
    if (!pick(s, t)) return;
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, s.min[k]! + t.offset[k]!);
      max[k] = Math.max(max[k]!, s.max[k]! + t.offset[k]!);
    }
  });
  return min[0] === Infinity ? null : { min, max };
}
