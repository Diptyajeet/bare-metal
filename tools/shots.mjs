// Takes pictures of the running site: node tools/shots.mjs <folder> [name=path[@WxH][!js]] ...
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('../apps/web/package.json', import.meta.url))('@playwright/test');

export const GPU_ARGS = ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])];
const [out = 'shots', ...jobs] = process.argv.slice(2);
const base = process.env.BASE ?? 'http://localhost:3000';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: GPU_ARGS });
const run = async (job) => {
  const [, name, where, w = '1440', h = '900', js] = /^([^=]+)=([^@!]+)(?:@(\d+)x(\d+))?(?:!(.*))?$/s.exec(job);
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, hasTouch: +w < 700, isMobile: +w < 700, reducedMotion: process.env.MOTION ? 'no-preference' : 'reduce' });
  await ctx.addCookies([{ name: 'quality', value: process.env.QUALITY ?? 'high', url: base }]);
  const p = await ctx.newPage();
  const log = [];
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.push(m.text().slice(0, 300)));
  p.on('pageerror', (e) => log.push(`page error: ${e.message.slice(0, 300)}`));
  await p.goto(base + where);
  const ready = () => p.waitForFunction(() => { const s = window.stage?.read(); return s && !s.opening && s.loaded.length >= 3 && (s.settled || s.crankSpeed > 1 || window.stage.stats.frames > 160); }, null, { timeout: 45000 });
  try { await ready(); if (js) { await p.evaluate(js); await p.waitForTimeout(900); await ready(); } } catch (e) { log.push(`not ready: ${e.message.split('\n')[0]}`); }
  await p.waitForTimeout(700);
  await p.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 88 });
  const info = await p.evaluate(() => { const s = window.stage?.read(); return s && `${s.calls} draws, ${Math.round(s.triangles / 1000)}k tris, ${s.loaded.length} packages, tier ${s.tier}`; });
  console.log(name, info ?? '', [...new Set(log)].slice(0, 6).join('\n   ') || 'no errors');
  await ctx.close();
};
const left = [...jobs];
await Promise.all(Array.from({ length: 4 }, async () => { while (left.length) await run(left.shift()); }));
await browser.close();
