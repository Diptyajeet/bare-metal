// Makes the still pictures shown before 3D has loaded, and instead of 3D when a visitor chooses "Still pictures".
// Start the app first, then: node tools/stills.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { GPU_ARGS } from './gpu.mjs';
const { chromium } = createRequire(new URL('../apps/web/package.json', import.meta.url))('@playwright/test');

const out = path.resolve(import.meta.dirname, '../apps/web/public/stills');
const base = process.env.BASE ?? 'http://localhost:3210';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: GPU_ARGS });
const systems = ['engine', 'cooling', 'air-exhaust', 'drivetrain', 'suspension', 'brakes', 'body', 'aero', 'electronics', 'cabin'];
const jobs = ['', ...systems].flatMap((s) => [[s, 1600, 1000, ''], [s, 390, 844, '-phone']]);
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let j; (j = jobs.shift());) {
    const [sys, width, height, end] = j;
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: end ? 2 : 1, reducedMotion: 'reduce' });
    await ctx.addCookies([{ name: 'quality', value: 'high', url: base }]);
    const p = await ctx.newPage();
    await p.goto(`${base}/m4${sys && `/${sys}`}`);
    await p.waitForFunction(() => { const s = window.stage?.read(); return s && s.loaded.length >= 3 && (s.settled || window.stage.stats.frames > 200); }, null, { timeout: 45000 });
    // only the picture: names, panel and buttons are real text on the page
    await p.addStyleTag({ content: '.bench > :not(.viewer), .part-labels { visibility: hidden !important }' }).catch(() => {});
    await p.evaluate(() => { for (const e of document.querySelectorAll('.bench > :not(.viewer), .part-labels')) e.style.visibility = 'hidden'; });
    await p.waitForTimeout(900);
    const file = path.join(out, `${sys || 'home'}${end}.jpg`);
    await p.screenshot({ path: file, type: 'jpeg', quality: 80 });
    console.log(path.basename(file), Math.round(fs.statSync(file).size / 1024), 'KB');
    await ctx.close();
  }
}));
await browser.close();
