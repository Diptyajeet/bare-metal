// Measures the built site on this computer and writes docs/BENCHMARKS.md. Takes about a minute.
//   pnpm --filter @bm/web build, then: pnpm bench
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { GPU_ARGS } from './gpu.mjs';
const { chromium } = createRequire(new URL('../apps/web/package.json', import.meta.url))('@playwright/test');

const root = path.resolve(import.meta.dirname, '..');
const PORT = 3212;
const base = `http://localhost:${PORT}`;
const server = spawn(process.execPath, [path.join(root, 'apps/web/e2e/server.mjs'), String(PORT)], { stdio: 'ignore', env: { ...process.env, BM_BENCH: '1' } });
const stop = () => { try { if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], { stdio: 'ignore' }); else server.kill('SIGTERM'); } catch { /* already gone */ } };
process.on('exit', stop);
for (let i = 0; ; i++) { try { if ((await fetch(`${base}/api/health`)).ok) break; } catch { /* not yet */ } if (i > 100) throw new Error('The app did not start'); await new Promise((r) => setTimeout(r, 200)); }
const pick = (list, q) => { const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const ms = (x) => `${x.toFixed(1)} ms`;
const mb = (x) => `${(x / 1e6).toFixed(2)} MB`;
const ready = (p) => p.waitForFunction(() => { const s = window.stage?.read(); return s && !s.opening && s.loaded.length === 10 && (s.settled || window.stage.stats.frames > 200); }, null, { timeout: 30000 });
const browser = await chromium.launch({ args: GPU_ARGS });
const rows = [];

// --- how long one complete frame takes, waiting for the graphics card each time
const VIEWS = { 'Studio': '/m4', 'Engine apart, turbo chosen': '/m4/engine/turbo-front?x=0.7', 'Engine running, cut open': '/m4/engine?run=1&flow=1&cut=z0', 'Whole car in X-ray': '/m4?look=xray', 'Whole car apart': '/m4?x=1' };
const frames = [];
const load = async (url, tier, size = { width: 1920, height: 1080 }) => {
  const ctx = await browser.newContext({ viewport: size, reducedMotion: 'reduce' });
  await ctx.addCookies([{ name: 'quality', value: tier, url: base }]);
  const p = await ctx.newPage();
  await p.goto(base + url);
  await p.evaluate(() => window.stage?.preload?.());
  await p.waitForFunction(() => window.stage);
  await p.evaluate(() => window.stage.preload());
  await ready(p);
  return p;
};
let adapter = '';
for (const tier of ['medium', 'high', 'ultra']) for (const [name, url] of Object.entries(VIEWS)) {
  const p = await load(url, tier);
  const r = await p.evaluate(async () => {
    const s = window.stage; s.measuring = true; const rend = s.o.renderer; const dev = rend.backend.device; const out = [];
    for (let i = 0; i < 40; i++) { await new Promise((f) => requestAnimationFrame(f)); const t = performance.now(); s.dirty = true; s.frame(1 / 60); await dev.queue.onSubmittedWorkDone(); if (i >= 10) { if (s.read().calls < 3) throw new Error('Nothing was drawn'); out.push(performance.now() - t); } }
    const a = (await navigator.gpu.requestAdapter())?.info;
    return { out, ...s.read(), gpu: a ? `${a.vendor} ${a.architecture} ${a.description}`.trim() : '' };
  });
  adapter = r.gpu;
  frames.push([tier, name, pick(r.out, 0.5), pick(r.out, 0.95), r.calls, r.triangles]);
  await p.context().close();
}
// --- memory: open and close every mode many times
const p = await load('/m4', 'medium', { width: 1280, height: 800 });
const mem = async () => { const c = await p.context().newCDPSession(p); await c.send('HeapProfiler.collectGarbage'); const { usedSize } = await c.send('Runtime.getHeapUsage'); await c.detach(); const r = await p.evaluate(() => window.stage.read()); return { heap: usedSize, geometries: r.geometries, textures: r.textures }; };
const lap = async () => {
  for (const [n, h] of [['Engine', 'Engine'], ['Brakes', 'Brakes'], ['Cooling', 'Cooling'], ['Cabin', 'Cabin']]) {
    await p.getByRole('navigation', { name: 'Systems' }).getByRole('link', { name: n, exact: true }).click();
    await p.getByRole('heading', { name: h, exact: true, level: 1 }).waitFor();
    for (const b of ['X-ray', 'Structure', 'Studio', 'Cut open', 'Cut open']) await p.getByRole('button', { name: b, exact: true }).click();
  }
};
await lap(); await lap();
const before = await mem();
for (let i = 0; i < 12; i++) await lap();
const after = await mem();
await p.context().close();

// --- loading, over a connection like a good mobile one
const web = [];
for (const [name, url, size] of [['Car, desktop', '/m4', [1440, 900]], ['Car, phone size', '/m4', [390, 844]], ['Part page, desktop', '/m4/engine/turbo-front', [1440, 900]]]) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] } });
  const q = await ctx.newPage();
  const cdp = await ctx.newCDPSession(q);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 });
  const size3d = {}; const types = { script: 0, css: 0 }; const ids = new Map();
  cdp.on('Network.responseReceived', (e) => ids.set(e.requestId, [e.response.url, e.type]));
  cdp.on('Network.loadingFinished', (e) => { const [u, t] = ids.get(e.requestId) ?? ['', '']; const m = /packages\/([a-z]+)\./.exec(u); if (m) size3d[m[1]] = e.encodedDataLength; else if (t === 'Script') types.script += e.encodedDataLength; else if (t === 'Stylesheet') types.css += e.encodedDataLength; });
  await q.addInitScript(() => {
    window.web = { lcp: 0, cls: 0, inp: 0, first: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.web.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.web.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) window.web.inp = Math.max(window.web.inp, e.duration); }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
    const t = setInterval(() => { if (window.stage?.read().loaded.length) { window.web.first = performance.now(); clearInterval(t); } }, 50);
  });
  await q.goto(base + url);
  await q.waitForFunction(() => window.web.first > 0, null, { timeout: 30000 });
  const first3d = Object.values(size3d).reduce((a, b) => a + b, 0);
  const lcp = await q.evaluate(() => window.web.lcp);
  if (size[0] > 1000) for (const b of ['X-ray', 'Structure', 'Studio', 'Cut open', 'Names']) { await q.getByRole('button', { name: b, exact: true }).click(); await q.waitForTimeout(150); }
  const w = await q.evaluate(() => window.web);
  web.push([name, lcp, w.cls, size[0] > 1000 ? w.inp : null, w.first, first3d, types.script]);
  await ctx.close();
}
await browser.close();

// --- the server under load
const hits = [];
for (const [name, url, n, at] of [['Part page', '/m4/engine/turbo-front', 400, 20], ['Search page', '/search?q=turbo', 300, 20]]) {
  const t = []; let left = n; let bad = 0; const start = performance.now();
  await Promise.all(Array.from({ length: at }, async () => { while (left-- > 0) { const s = performance.now(); const r = await fetch(base + url); await r.arrayBuffer(); if (!r.ok) bad++; t.push(performance.now() - s); } }));
  hits.push([name, n, at, n / ((performance.now() - start) / 1000), pick(t, 0.5), pick(t, 0.95), bad]);
}
stop();
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'packages/content/src/generated/manifest.json'), 'utf8'));
let gpuName = adapter;
if (process.platform === 'win32') try { gpuName = execFileSync('powershell', ['-NoProfile', '-Command', "(Get-CimInstance Win32_VideoController | Sort-Object AdapterRAM -Descending | Select-Object -First 1).Name"], { encoding: 'utf8' }).trim() || adapter; } catch { /* keep the browser's name */ }
const table = (head, body) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${body.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`;
const met = (ok) => (ok ? 'met' : '**missed**');
const worstDraw = Math.max(...frames.map((f) => f[4]));
const medium = Math.max(...frames.filter((f) => f[0] === 'medium').map((f) => f[3]));
const biggest = Object.entries(manifest.packages).filter(([k]) => k !== 'body').sort((a, b) => b[1].bytes - a[1].bytes)[0];
rows.push(
  ['Largest text or picture appears (LCP)', '< 2.5 s', web.map((w) => `${(w[1] / 1000).toFixed(2)} s`).join(', '), met(web.every((w) => w[1] < 2500))],
  ['Layout movement (CLS)', '< 0.1', web.map((w) => w[2].toFixed(3)).join(', '), met(web.every((w) => w[2] < 0.1))],
  ['Slowest answer to a click', '< 200 ms', web.filter((w) => w[3] !== null).map((w) => `${Math.round(w[3])} ms`).join(', '), met(web.every((w) => w[3] === null || w[3] < 200))],
  ['3D files before the first 3D picture', '< 6 MB', web.map((w) => mb(w[5])).join(', '), met(web.every((w) => w[5] < 6e6))],
  ['Largest system package', '< 4 MB', `${mb(biggest[1].bytes)} (${biggest[0]})`, met(biggest[1].bytes < 4e6)],
  ['Draw calls per frame', '< 150', `${worstDraw} at most`, met(worstDraw < 150)],
  ['3D objects in memory after 48 view changes', 'no growth', `geometries ${before.geometries} → ${after.geometries}, textures ${before.textures} → ${after.textures}, script memory ${mb(before.heap)} → ${mb(after.heap)}`, met(after.geometries <= before.geometries && after.textures <= before.textures && after.heap < before.heap * 1.15)],
  ['60 pictures a second on Medium, laptop with Core Ultra 5 125H', '≥ 45 always', `not measured: this is another computer. Here the slowest 5% of Medium frames need ${ms(medium)}`, 'open'],
);
const text = `# Benchmarks

Written by \`pnpm bench\` (tools/bench.mjs). Do not edit by hand.

- Date: ${new Date().toISOString().slice(0, 10)}
- Computer: ${os.cpus()[0].model.trim()}, ${Math.round(os.totalmem() / 2 ** 30)} GB memory, ${gpuName}
- System: ${os.type()} ${os.release()}, Node ${process.version}, Chromium ${browser.version()} without a window, production build
- Code: ${execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()} plus any uncommitted changes

**This is a fast desktop computer. The numbers do not say how the site runs on a laptop or a phone.** Run the same command there; docs/OWNER_TODO.md has the steps.

## Targets

${table(['What', 'Target', 'Result', ''], rows)}
Loading was measured with a limited connection: 10 Mbit/s and 40 ms delay. The three values are the car on a desktop window, the car on a phone-sized window, and a part page. A phone-sized window on this computer is not a phone.

## Time for one frame at 1920 x 1080

Measured from the start of our work to the end of the graphics card's work, for 30 frames. The browser draws one frame per screen refresh, so faster frames do not add pictures. 16.7 ms is 60 pictures a second.

${table(['Quality', 'View', 'Middle', 'Slowest 5%', 'Draw calls', 'Triangles, all passes'], frames.map((f) => [f[0], f[1], ms(f[2]), ms(f[3]), f[4], `${(f[5] / 1e6).toFixed(2)} M`]))}
## Loading

${table(['Page', 'LCP', 'First 3D picture', '3D files', 'Scripts'], web.map((w) => [w[0], `${(w[1] / 1000).toFixed(2)} s`, `${(w[4] / 1000).toFixed(2)} s`, mb(w[5]), mb(w[6])]))}
## Server on this computer, with the built-in local database

${table(['Page', 'Requests', 'At the same time', 'Per second', 'Middle', 'Slowest 5%', 'Errors'], hits.map((h) => [h[0], h[1], h[2], h[3].toFixed(0), ms(h[4]), ms(h[5]), h[6]]))}`;
fs.writeFileSync(path.join(root, 'docs/BENCHMARKS.md'), text);
console.log(text);
process.exit(0);
