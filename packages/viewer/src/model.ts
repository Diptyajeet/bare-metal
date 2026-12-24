import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as THREE from 'three/webgpu';
import type { Slot } from './layout.ts';
import type { ClassName, Materials } from './materials.ts';

type Look = { cls: ClassName; rgb?: [number, number, number]; rough?: number; metal?: number; light?: number; alpha?: number };
/** Every material in the files becomes one of four shader families, with its details stored per vertex. */
const FAMILY: Record<string, Look> = {
  tech: { cls: 'tech' }, paint: { cls: 'paint' }, carbon: { cls: 'carbon' },
  black_gloss: { cls: 'tech', rgb: [0.012, 0.012, 0.013], rough: 0.22, metal: 0 },
  screen: { cls: 'tech', rgb: [0.02, 0.03, 0.035], rough: 0.12, metal: 0, light: 0.12 },
  lamp_white: { cls: 'tech', rgb: [0.85, 0.88, 0.9], rough: 0.35, metal: 0, light: 1 },
  lamp_red: { cls: 'tech', rgb: [0.42, 0.018, 0.012], rough: 0.35, metal: 0, light: 0.7 },
  glass: { cls: 'glass', rgb: [0.012, 0.014, 0.014], alpha: 0.62 },
  lens: { cls: 'glass', rgb: [0.03, 0.032, 0.034], alpha: 0.12 },
  lens_red: { cls: 'glass', rgb: [0.2, 0.008, 0.006], alpha: 0.6, light: 0.3 },
};
type Bucket = { pos: Float32Array[]; nor: Int16Array[]; col: Uint8Array[]; aux: Uint8Array[]; id: Float32Array[]; idx: Uint32Array[]; n: number };

export type PackageModel = { geometries: { cls: ClassName; geometry: THREE.BufferGeometry }[] };
let loader: GLTFLoader | null = null;

export async function loadPackage(url: string, pkg: string, slots: Slot[], signal: AbortSignal): Promise<PackageModel> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Could not load ${pkg} (${res.status})`);
  const data = await res.arrayBuffer();
  loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(data, '');
  signal.throwIfAborted();
  return merge(gltf.scene, new Map(slots.filter((s) => s.pkg === pkg).map((s) => [`${s.node}.${s.index}`, s])), signal);
}

/** Joins all objects of a package into one mesh per shader family. Each vertex remembers which object it belongs to. */
async function merge(scene: THREE.Object3D, byName: Map<string, Slot>, signal: AbortSignal): Promise<PackageModel> {
  scene.updateMatrixWorld(true);
  const buckets = new Map<ClassName, Bucket>();
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  const meshes: THREE.Mesh[] = [];
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  let since = performance.now();
  for (const mesh of meshes) {
    // large packages take a while: let the page answer in between
    if (performance.now() - since > 8) { await new Promise((r) => setTimeout(r)); signal.throwIfAborted(); since = performance.now(); }
    let named: THREE.Object3D | null = mesh;
    let slot: Slot | undefined;
    while (named && !slot) {
      const n = String(named.userData['name'] ?? named.name);
      slot = byName.get(/\.\d+$/.test(n) ? n : `${n}.0`);
      named = named.parent;
    }
    if (!slot) continue;
    const look = FAMILY[(mesh.material as THREE.Material).name] ?? FAMILY['tech']!;
    let b = buckets.get(look.cls);
    if (!b) buckets.set(look.cls, (b = { pos: [], nor: [], col: [], aux: [], id: [], idx: [], n: 0 }));
    const g = mesh.geometry;
    const [p, n, c, uv] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('color'), g.getAttribute('uv')] as (THREE.BufferAttribute | undefined)[];
    const count = p!.count;
    const [pos, nor, col, aux] = [new Float32Array(count * 3), new Int16Array(count * 4), new Uint8Array(count * 4), new Uint8Array(count * 4)];
    nm.getNormalMatrix(mesh.matrixWorld);
    const byte = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255);
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(p!, i).applyMatrix4(mesh.matrixWorld).toArray(pos, i * 3);
      v.fromBufferAttribute(n!, i).applyMatrix3(nm).normalize();
      nor.set([v.x * 32767, v.y * 32767, v.z * 32767, 0], i * 4);
      const rgb = look.rgb ?? (c ? [c.getX(i), c.getY(i), c.getZ(i)] : [0.5, 0.5, 0.5]);
      col.set([byte(rgb[0]!), byte(rgb[1]!), byte(rgb[2]!), byte(look.rough ?? (c && c.itemSize > 3 ? c.getW(i) : 0.5))], i * 4);
      aux.set([byte(look.metal ?? (uv ? uv.getX(i) : 0)), byte(look.light ?? 0), byte(look.alpha ?? 1), 0], i * 4);
    }
    const src = g.index!;
    const idx = new Uint32Array(src.count);
    for (let i = 0; i < src.count; i++) idx[i] = src.getX(i) + b.n;
    if (mesh.matrixWorld.determinant() < 0) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1]!, idx[i]!];
    b.pos.push(pos); b.nor.push(nor); b.col.push(col); b.aux.push(aux); b.idx.push(idx); b.id.push(new Float32Array(count).fill(slot.id));
    b.n += count;
  }
  const join = <T extends Float32Array | Int16Array | Uint8Array | Uint32Array>(list: T[], make: (n: number) => T) => {
    const out = make(list.reduce((s, a) => s + a.length, 0));
    let o = 0;
    for (const a of list) { out.set(a, o); o += a.length; }
    return out;
  };
  return {
    geometries: [...buckets].map(([cls, b]) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(join(b.pos, (n) => new Float32Array(n)), 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(join(b.nor, (n) => new Int16Array(n)), 4, true));
      geometry.setAttribute('aColor', new THREE.BufferAttribute(join(b.col, (n) => new Uint8Array(n)), 4, true));
      geometry.setAttribute('aAux', new THREE.BufferAttribute(join(b.aux, (n) => new Uint8Array(n)), 4, true));
      geometry.setAttribute('aId', new THREE.BufferAttribute(join(b.id, (n) => new Float32Array(n)), 1));
      geometry.setIndex(new THREE.BufferAttribute(join(b.idx, (n) => new Uint32Array(n)), 1));
      return { cls, geometry };
    }),
  };
}

export type Built = { solid: THREE.Mesh[]; classes: ClassName[]; ghost: THREE.Mesh[]; pick: THREE.Mesh[]; pkg: string; dispose(): void };
/** One triangle for every material. Drawing it once prepares the shader, so the first X-ray or cut does not have to wait. */
export function buildPrimer(from: THREE.BufferGeometry, mats: Materials): THREE.Mesh[] {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(from.attributes) as [string, THREE.BufferAttribute][]) g.setAttribute(name, new THREE.BufferAttribute(a.array.slice(0, 3 * a.itemSize), a.itemSize, a.normalized));
  if (from.index) g.setIndex(new THREE.BufferAttribute(new Uint32Array([0, 1, 2]), 1));
  return [mats.solid.tech, mats.solid.paint, mats.solid.carbon, mats.solid.glass, mats.open.tech, mats.open.paint, mats.open.carbon, mats.ghostDepth, mats.ghost].map((m) => {
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    return o;
  });
}
export function buildMeshes(pkg: string, model: PackageModel, mats: Materials): Built {
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => {
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = order;
    o.matrixAutoUpdate = false;
    return o;
  };
  const solid = model.geometries.map(({ cls, geometry }) => mesh(geometry, mats.solid[cls], cls === 'glass' ? 4 : 0));
  const ghost = model.geometries.flatMap(({ geometry }) => [mesh(geometry, mats.ghostDepth, 2), mesh(geometry, mats.ghost, 3)]);
  const pick = model.geometries.map(({ geometry }) => mesh(geometry, mats.pick, 0));
  return { pkg, classes: model.geometries.map((g) => g.cls), solid, ghost, pick, dispose: () => model.geometries.forEach((g) => g.geometry.dispose()) };
}
