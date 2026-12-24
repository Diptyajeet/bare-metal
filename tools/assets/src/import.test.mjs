import { Document } from '@gltf-transform/core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { io } from './gltf.mjs';
import { importModel } from './import.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-import-'));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
const rights = { seller: 'A shop', title: 'Coupe', url: 'https://example.com', licence: 'Extended', bought: '2026-01-01', allowsWebDisplay: true };
const cube = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z])));
const FACES = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
/** Boxes: name, middle, half size. */
function model(boxes, change = (v) => v) {
  const doc = new Document();
  const buf = doc.createBuffer();
  const scene = doc.createScene();
  for (const [name, mid, half] of boxes) {
    const pos = new Float32Array(cube.flatMap((c) => change(c.map((s, k) => mid[k] + s * half[k]))));
    const acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
    const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', pos)).setAttribute('NORMAL', acc('VEC3', new Float32Array(cube.flatMap((c) => c.map((x) => x / Math.sqrt(3)))))).setIndices(acc('SCALAR', new Uint16Array(FACES))).setMaterial(doc.createMaterial('red').setBaseColorFactor([0.8, 0.1, 0.1, 1]));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  }
  return doc;
}
const wheel = (x, z) => [[x, 0.34, z], [0.34, 0.34, 0.13]];
const CAR = [['Body_Paint', [1.55, 0.7, 0], [2.397, 0.6, 0.94]], ['Whl_LF', ...wheel(0, 0.8)], ['Whl_RF', ...wheel(0, -0.8)], ['Whl_LR', ...wheel(2.857, 0.8)], ['Whl_RR', ...wheel(2.857, -0.8)]];
const base = { packages: { body: {} }, nodes: { bonnet: { pkg: 'body', mat: 'paint' }, roof: { pkg: 'body', mat: 'paint' } } };
const map = { rights, wheels: { fl: 'Whl_LF', fr: 'Whl_RF', rl: '/^whl_lr$/i', rr: 'Whl_RR' }, objects: { bonnet: 'Body_Paint' } };
const run = async (doc, m = map, name = 'car.glb') => {
  const raw = path.join(dir, 'raw');
  fs.mkdirSync(raw, { recursive: true });
  await io.write(path.join(raw, 'body.glb'), model([['bonnet', [1.55, 0.7, 0], [2.397, 0.6, 0.94]], ['roof', [1.55, 1, 0], [0.5, 0.1, 0.5]]]));
  const file = path.join(dir, name);
  await io.write(file, doc);
  return importModel({ file, map: m, raw, out: path.join(dir, 'out'), pub: path.join(dir, 'pub'), base });
};

describe('import of a licensed model', () => {
  it('finds scale, direction and height from the wheels', async () => {
    // centimetres, Z up, nose towards +Y, far from the middle: a common export
    const r = await run(model(CAR, ([x, y, z]) => [-z * 100 + 500, -x * 100 - 90, y * 100 + 33]));
    expect(r.problems).toEqual([]);
    expect(r.scale).toBeCloseTo(0.01, 5);
    const b = r.manifest.nodes.bonnet;
    [[b.min, [-0.847, 0.1, -0.94]], [b.max, [3.947, 1.3, 0.94]]].forEach(([a, e]) => a.forEach((v, k) => expect(v).toBeCloseTo(e[k], 3)));
    expect(b.licensed).toBe(true);
    expect(r.manifest.nodes.roof.licensed).toBeUndefined();
    expect(r.unused).toHaveLength(4);
  });
  it('refuses models from games and models without rights', async () => {
    expect((await run(model(CAR), map, 'm4_forza_horizon.glb')).problems.join()).toContain('taken out of a game');
    expect((await run(model([...CAR, ['NinjaRipper_mesh', [0, 1, 0], [0.1, 0.1, 0.1]]]))).problems.join()).toContain('taken out of a game');
    expect((await run(model(CAR), { ...map, rights: { ...rights, allowsWebDisplay: false } })).problems.join()).toContain('allowsWebDisplay');
    expect((await run(model(CAR), { ...map, rights: undefined })).problems.length).toBeGreaterThan(4);
  });
  it('says which names were not found', async () => {
    expect((await run(model(CAR), { ...map, objects: { bonnet: 'Hood', nonsense: 'x' } })).problems.join()).toContain('nonsense');
    expect((await run(model(CAR), { ...map, objects: { bonnet: 'Hood' } })).problems.join()).toContain('Hood');
  });
});
