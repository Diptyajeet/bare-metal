import { NodeIO, VertexLayout, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
export const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
  .setVertexLayout(VertexLayout.SEPARATE);

const r = (n) => Math.round(n * 1e4) / 1e4;
/** "piston.3" is placement 3 of the shared mesh "piston". */
export const baseName = (n) => n.replace(/\.\d+$/, '');
const triangles = (mesh) => mesh.listPrimitives().reduce((s, p) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);

export function inspect(doc, pkg) {
  const nodes = {};
  for (const n of doc.getRoot().listNodes()) {
    const mesh = n.getMesh();
    if (!mesh) continue;
    const { min, max } = getBounds(n);
    const key = baseName(n.getName());
    const e = (nodes[key] ??= { pkg, pivot: n.getWorldTranslation().map(r), min: min.map(r), max: max.map(r), tris: triangles(mesh), count: 0, mat: mesh.listPrimitives()[0].getMaterial()?.getName() ?? 'tech' });
    e.count++;
    e.min = e.min.map((v, i) => Math.min(v, r(min[i])));
    e.max = e.max.map((v, i) => Math.max(v, r(max[i])));
  }
  return nodes;
}

/** Scale, axis, names, triangle count and texture size. */
export function checkModel(doc, pkg, limits = { triangles: 450_000, texture: 2048 }) {
  const out = [];
  const root = doc.getRoot();
  const { min, max } = getBounds(root.listScenes()[0]);
  const size = max.map((v, i) => v - min[i]);
  if (size[0] > 6 || size[1] > 2 || size[2] > 2.6) out.push(`${pkg}: size ${size.map((v) => v.toFixed(2))} m is larger than a car`);
  if (pkg === 'body') {
    if (Math.abs(size[0] - 4.794) > 0.06) out.push(`body: length ${size[0].toFixed(3)} m, expected 4.794 m along X`);
    if (!(size[0] > size[2] && size[2] > size[1])) out.push('body: axes look wrong, expected X long, Z wide, Y up');
  }
  if (min[1] < -0.02) out.push(`${pkg}: reaches ${min[1].toFixed(3)} m below the ground`);
  const seen = new Set();
  let tris = 0;
  for (const n of root.listNodes()) {
    if (!n.getMesh()) continue;
    if (!/^[a-z][a-z0-9_]*(\.\d+)?$/.test(n.getName())) out.push(`${pkg}: bad object name "${n.getName()}"`);
    if (seen.has(n.getName())) out.push(`${pkg}: duplicate object "${n.getName()}"`);
    seen.add(n.getName());
    tris += triangles(n.getMesh());
  }
  if (tris > limits.triangles) out.push(`${pkg}: ${Math.round(tris)} triangles is over ${limits.triangles}`);
  for (const t of root.listTextures()) {
    const s = t.getSize();
    if (s && Math.max(...s) > limits.texture) out.push(`${pkg}: texture ${t.getName()} is ${s.join('x')}`);
  }
  return out;
}

export async function optimise(doc) {
  await doc.transform(dedup(), weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8, quantizeTexcoord: 8 }));
}
