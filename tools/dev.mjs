// Starts everything on this computer: pnpm dev. No accounts and no internet needed.
// "pnpm dev --edge" also runs the Cloudflare Worker locally and sends uploads through it.
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const edge = process.argv.includes('--edge');
const env = { ...process.env, ...(edge && { EDGE_URL: 'http://localhost:3220', EDGE_SECRET: 'local-only-secret-local-only-secret' }) };
const run = (filter, script) => spawn(`pnpm --filter ${filter} ${script}`, { cwd: root, env, stdio: 'inherit', shell: true });
const jobs = [run('@bm/web', 'dev'), ...(edge ? [run('@bm/edge', 'dev')] : [])];
console.log('\nOpen http://localhost:3210. Messages such as sign-up links appear here.\n');
for (const j of jobs) j.on('exit', (code) => { for (const o of jobs) if (o !== j) o.kill(); process.exitCode = code ?? 0; });
