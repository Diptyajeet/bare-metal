// Fits a licensed car model to the part names of this project.
//   node tools/assets/src/import.mjs my-car.glb my-car.map.json
// The result goes to models-private/ and apps/web/public/packages-private/, which git ignores.
// docs/OWNER_TODO.md explains which model to buy and how to write the map file.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { baseName, checkModel, inspect, io, optimise } from './gltf.mjs';

const WHEELBASE = 2.857; // metres, published
const FAMILIES = ['tech', 'paint', 'carbon', 'black_gloss', 'glass', 'lens', 'lens_red', 'lamp_white', 'lamp_red', 'screen'];
/** Names of racing games and of tools that take models out of games. */
const GAME = /\b(forza|gran.?turismo|gt[ -]?sport|gta|assetto.?corsa|need.?for.?speed|nfs|the.?crew|driveclub|project.?cars|iracing|beamng|ninja.?ripper\w*|game.?rip|ripped|extracted.?from)\b/i;

export function checkRights(map, doc, file) {
  const out = [];
  for (const k of ['seller', 'title', 'url', 'licence', 'bought']) if (!map.rights?.[k]) out.push(`rights.${k} is missing. Write down where the model comes from.`);
  if (map.rights && map.rights.allowsWebDisplay !== true) out.push('rights.allowsWebDisplay must be true. Read the licence: a web page sends the model to every visitor.');
  const a = doc.getRoot().getAsset();
  const words = [file, a.generator, a.copyright, JSON.stringify(a.extras ?? ''), JSON.stringify(doc.getRoot().getExtras()), JSON.stringify(map.rights ?? ''), ...doc.getRoot().listNodes().map((n) => n.getName()), ...doc.getRoot().listMaterials().map((m) => m.getName())].join('\n').replace(/_/g, ' ');
  const hit = GAME.exec(words);
  if (hit) out.push(`"${hit[0]}" suggests that this model was taken out of a game. Such models cannot be used, whatever the seller says.`);
  return out;
}

const list = (x) => (Array.isArray(x) ? x : [x]);
const matcher = (s) => { const re = /^\/(.*)\/(i?)$/.exec(s); return re ? (n) => new RegExp(re[1], re[2]).test(n) : (n) => n === s; };

/** All triangles of the chosen objects in world space, with colour and roughness written into the vertices. */
function collect(doc, names, family) {
  const tests = list(names).map(matcher);
  const out = { pos: [], nor: [], col: [], uv: [], idx: [] };
  const used = new Set();
  const visit = (n, inside) => {
    const take = inside || tests.some((t) => t(n.getName()));
    const mesh = n.getMesh();
    if (take && mesh) {
      used.add(n);
      const m = n.getWorldMatrix();
      const det = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
      // normals need the inverse transpose, here from cross products of the columns
      const [a, b, c] = [[m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]]];
      const x = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const N = [x(b, c), x(c, a), x(a, b)];
      for (const p of mesh.listPrimitives()) {
        if (p.getMode() !== 4) continue;
        const [P, Q, mat] = [p.getAttribute('POSITION'), p.getAttribute('NORMAL'), p.getMaterial()];
        const base = mat?.getBaseColorFactor() ?? [0.5, 0.5, 0.5, 1];
        const [rough, metal] = [mat?.getRoughnessFactor() ?? 0.5, mat?.getMetallicFactor() ?? 0];
        const from = out.pos.length / 3;
        const [v, q] = [[0, 0, 0], [0, 1, 0]];
        for (let i = 0; i < P.getCount(); i++) {
          P.getElement(i, v);
          for (let k = 0; k < 3; k++) out.pos.push(m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k]);
          if (Q) Q.getElement(i, q);
          const w = [0, 1, 2].map((k) => (N[0][k] * q[0] + N[1][k] * q[1] + N[2][k] * q[2]) * Math.sign(det || 1));
          const l = Math.hypot(...w) || 1;
          out.nor.push(w[0] / l, w[1] / l, w[2] / l);
          out.col.push(base[0], base[1], base[2], rough);
          out.uv.push(metal, 0);
        }
        const I = p.getIndices();
        const n3 = I ? I.getCount() : P.getCount();
        for (let i = 0; i < n3; i += 3) { const t = [0, 1, 2].map((k) => from + (I ? I.getScalar(i + k) : i + k)); if (det < 0) t.reverse(); out.idx.push(...t); }
      }
    }
    for (const k of n.listChildren()) visit(k, take);
  };
  doc.getRoot().listScenes()[0].listChildren().forEach((n) => visit(n, false));
  return { ...out, used, family };
}
const box = (pos) => { const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { const k = i % 3; if (pos[i] < min[k]) min[k] = pos[i]; if (pos[i] > max[k]) max[k] = pos[i]; } return { min, max, mid: min.map((v, k) => (v + max[k]) / 2) }; };

/** Turns, scales and moves the model from its four wheels: nose to -X, up to +Y, front axle at 0, tyres on the ground. */
export function fitFrom(wheels) {
  const { fl, fr, rl, rr } = wheels;
  const mean = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const len = (a) => Math.hypot(...a);
  const [f, r] = [mean(fl.mid, fr.mid), mean(rl.mid, rr.mid)];
  const back = sub(r, f);
  const scale = WHEELBASE / len(back);
  const X = back.map((v) => v / len(back));
  // left is -Z in the mirror sense: our left side is +Z
  const l = sub(fl.mid, fr.mid);
  const d = l.reduce((s, v, i) => s + v * X[i], 0);
  const z = l.map((v, i) => v - d * X[i]);
  const Z = z.map((v) => v / len(z));
  const Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
  const turn = (v) => [X, Y, Z].map((a) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]);
  const c = turn(f);
  return { scale, turn, point: (v) => { const t = turn(v); return [0, 1, 2].map((k) => (t[k] - c[k]) * scale); } };
}

export async function importModel({ file, map, raw, out, pub, base }) {
  const src = await io.read(file);
  const problems = checkRights(map, src, path.basename(file));
  const names = Object.values(base.nodes).length;
  const objects = map.objects ?? {};
  for (const n of Object.keys(objects)) if (!base.nodes[n]) problems.push(`"${n}" is not an object of this project.`);
  for (const w of ['fl', 'fr', 'rl', 'rr']) if (!map.wheels?.[w]) problems.push(`wheels.${w} is missing. The four wheels give scale and position.`);
  if (problems.length) return { problems };
  const wheels = {};
  for (const w of ['fl', 'fr', 'rl', 'rr']) { const g = collect(src, map.wheels[w]); if (!g.pos.length) problems.push(`wheels.${w}: nothing called ${JSON.stringify(map.wheels[w])}`); else wheels[w] = box(g.pos); }
  if (problems.length) return { problems };
  const fit = fitFrom(wheels);
  const parts = {};
  const used = new Set();
  let low = 1e9;
  const place = (g) => { for (let i = 0; i < g.pos.length; i += 3) { const p = fit.point(g.pos.slice(i, i + 3)); const n = fit.turn(g.nor.slice(i, i + 3)); for (let k = 0; k < 3; k++) { g.pos[i + k] = p[k]; g.nor[i + k] = n[k]; } } return g; };
  for (const w of Object.keys(wheels)) low = Math.min(low, box(place(collect(src, map.wheels[w])).pos).min[1]);
  for (const [node, def] of Object.entries(objects)) {
    const d = typeof def === 'object' && !Array.isArray(def) ? def : { from: def };
    const family = d.material ?? base.nodes[node].mat;
    if (!FAMILIES.includes(family)) problems.push(`${node}: unknown material "${family}"`);
    const g = place(collect(src, d.from, family));
    if (!g.pos.length) { problems.push(`${node}: nothing called ${JSON.stringify(d.from)}`); continue; }
    g.used.forEach((n) => used.add(n));
    for (let i = 1; i < g.pos.length; i += 3) g.pos[i] -= low;
    parts[node] = g;
  }
  if (problems.length) return { problems };
  const manifest = structuredClone(base);
  fs.mkdirSync(out, { recursive: true });
  fs.mkdirSync(pub, { recursive: true });
  const touched = new Set(Object.keys(parts).map((n) => base.nodes[n].pkg));
  for (const pkg of touched) {
    const doc = await io.read(path.join(raw, `${pkg}.glb`));
    const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
    const byName = new Map(doc.getRoot().listMaterials().map((m) => [m.getName(), m]));
    for (const n of doc.getRoot().listNodes()) {
      const g = n.getMesh() && parts[baseName(n.getName())];
      if (!g) continue;
      const mid = box(g.pos).mid;
      const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
      const local = Float32Array.from(g.pos, (v, i) => v - mid[i % 3]);
      if (!byName.has(g.family)) byName.set(g.family, doc.createMaterial(g.family));
      n.setMesh(doc.createMesh(baseName(n.getName())).addPrimitive(doc.createPrimitive().setAttribute('POSITION', acc('VEC3', local)).setAttribute('NORMAL', acc('VEC3', new Float32Array(g.nor))).setAttribute('COLOR_0', acc('VEC4', new Float32Array(g.col))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(g.uv))).setIndices(acc('SCALAR', new Uint32Array(g.idx))).setMaterial(byName.get(g.family))));
      n.setTranslation(mid).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
    }
    problems.push(...checkModel(doc, pkg));
    const nodes = inspect(doc, pkg);
    await optimise(doc);
    const bin = await io.writeBinary(doc);
    if (bin.length > 6e6) problems.push(`${pkg}: ${(bin.length / 1e6).toFixed(1)} MB. Reduce the triangle count in Blender first (Decimate).`);
    const name = `${pkg}.${createHash('sha256').update(bin).digest('hex').slice(0, 12)}.glb`;
    for (const f of fs.readdirSync(pub)) if (f.startsWith(`${pkg}.`)) fs.rmSync(path.join(pub, f));
    fs.writeFileSync(path.join(pub, name), bin);
    for (const [k, v] of Object.entries(nodes)) manifest.nodes[k] = parts[k] ? { ...v, licensed: true } : v;
    manifest.packages[pkg] = { file: name, bytes: bin.length, tris: Object.values(nodes).reduce((s, n) => s + n.tris * n.count, 0) };
  }
  const free = src.getRoot().listNodes().filter((n) => n.getMesh() && !used.has(n)).map((n) => n.getName());
  fs.writeFileSync(path.join(out, 'manifest.json'), `${JSON.stringify(manifest)}\n`);
  fs.writeFileSync(path.join(out, 'rights.json'), `${JSON.stringify(map.rights, null, 2)}\n`);
  return { problems, scale: fit.scale, replaced: Object.keys(parts), left: names - Object.keys(parts).length, unused: free, manifest, touched: [...touched] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, mapFile] = process.argv.slice(2);
  if (!file || !mapFile) { console.error('Use: node tools/assets/src/import.mjs <model.glb> <map.json>'); process.exit(1); }
  const root = path.resolve(import.meta.dirname, '../../..');
  const pub = path.join(root, 'apps/web/public/packages-private');
  const base = JSON.parse(fs.readFileSync(path.join(root, 'packages/content/src/generated/manifest.json'), 'utf8'));
  // unchanged packages are copied, so that the private folder is complete
  const res = await importModel({ file, map: JSON.parse(fs.readFileSync(mapFile, 'utf8')), raw: path.join(root, '.data/assets/raw'), out: path.join(root, 'models-private'), pub, base });
  if (res.manifest) for (const [p, x] of Object.entries(base.packages)) if (!res.touched.includes(p)) fs.copyFileSync(path.join(root, 'apps/web/public/packages', x.file), path.join(pub, x.file));
  if (res.replaced) console.log(`Scale ${res.scale.toFixed(4)}. Replaced ${res.replaced.length} objects, ${res.left} stay illustrative.${res.unused.length ? `\nNot used from the model: ${res.unused.join(', ')}` : ''}`);
  if (res.problems.length) { console.error(`\nProblems:\n - ${res.problems.join('\n - ')}`); process.exit(1); }
  console.log('Done. Start the site with BM_MODELS=private to see it.');
}
