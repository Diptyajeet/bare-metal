// Blender scripts -> raw GLB -> checked, compressed, content-hashed packages.
//   pnpm assets                 rebuild everything (needs BLENDER or tools/assets/config.json)
//   pnpm assets -- --skip-blender   reuse the raw files from the last run
//   pnpm assets -- --only engine,body
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { io, optimise, inspect, checkModel } from './gltf.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const raw = path.join(root, '.data/assets/raw');
const pub = path.join(root, 'apps/web/public/packages');
const gen = path.join(root, 'packages/content/src/generated');
export const PACKAGES = ['body', 'engine', 'cooling', 'exhaust', 'drivetrain', 'suspension', 'brakes', 'structure', 'electronics', 'cabin'];
const LIMIT = { body: 6e6, default: 4e6 };

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : PACKAGES;

function blender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  for (const base of [path.join(root, '../bare-metal-tools'), 'C:/Program Files/Blender Foundation']) {
    if (!fs.existsSync(base)) continue;
    const dir = fs.readdirSync(base).filter((d) => /^blender/i.test(d)).sort().pop();
    if (dir) return path.join(base, dir, process.platform === 'win32' ? 'blender.exe' : 'blender');
  }
  return 'blender';
}

if (!args.includes('--skip-blender')) {
  const exe = blender();
  const script = path.join(root, 'tools/assets/blender/export.py');
  // three processes keep peak memory low on a 16 GB laptop
  const queue = [...only];
  const run = async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      const { stdout, stderr } = await promisify(execFile)(exe, ['-b', '--factory-startup', '-P', script, '--', raw, p], { maxBuffer: 64e6 });
      if (!stdout.includes(`PACKAGE ${p}`)) throw new Error(`Blender failed on ${p}\n${(stderr + stdout).slice(-3000)}`);
      console.log('built', p);
    }
  };
  await Promise.all([run(), run(), run()]);
}

fs.mkdirSync(pub, { recursive: true });
fs.mkdirSync(gen, { recursive: true });
const file = path.join(gen, 'manifest.json');
const manifest = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { packages: {}, nodes: {} };
const problems = [];
for (const name of only) {
  const doc = await io.read(path.join(raw, `${name}.glb`));
  problems.push(...checkModel(doc, name));
  const nodes = inspect(doc, name);
  await optimise(doc);
  const bin = await io.writeBinary(doc);
  const hash = createHash('sha256').update(bin).digest('hex').slice(0, 12);
  for (const f of fs.readdirSync(pub)) if (f.startsWith(name + '.')) fs.rmSync(path.join(pub, f));
  fs.writeFileSync(path.join(pub, `${name}.${hash}.glb`), bin);
  if (bin.length > (LIMIT[name] ?? LIMIT.default)) problems.push(`${name}: ${(bin.length / 1e6).toFixed(1)} MB is over the package limit`);
  for (const k of Object.keys(manifest.nodes)) if (manifest.nodes[k].pkg === name) delete manifest.nodes[k];
  Object.assign(manifest.nodes, nodes);
  const tris = Object.values(nodes).reduce((s, n) => s + n.tris * n.count, 0);
  manifest.packages[name] = { file: `${name}.${hash}.glb`, bytes: bin.length, tris };
  console.log(name.padEnd(12), (bin.length / 1e6).toFixed(2), 'MB', tris, 'triangles', Object.keys(nodes).length, 'nodes');
}
const flows = path.join(raw, 'flows.json');
if (fs.existsSync(flows)) fs.copyFileSync(flows, path.join(gen, 'flows.json'));
const credits = fs.existsSync(path.join(root, 'docs/CREDITS.md')) ? fs.readFileSync(path.join(root, 'docs/CREDITS.md'), 'utf8') : '';
if (!credits.includes('tools/assets/blender')) problems.push('docs/CREDITS.md has no licence record for the models');
manifest.nodes = Object.fromEntries(Object.entries(manifest.nodes).sort(([a], [b]) => (a < b ? -1 : 1)));
fs.writeFileSync(file, JSON.stringify(manifest) + '\n');
if (problems.length) {
  console.error('\nProblems:\n - ' + problems.join('\n - '));
  process.exitCode = 1;
}
