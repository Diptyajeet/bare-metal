// Starts the built app with an empty database that belongs to the tests only.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const data = path.join(root, '.data', 'test');
fs.rmSync(data, { recursive: true, force: true });
const port = process.argv[2] ?? '3211';
const child = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', port], {
  cwd: root, stdio: 'inherit',
  env: { ...process.env, BM_DATA: data, BM_TEST: '1', DATABASE_URL: '', EDGE_URL: '', OWNER_EMAIL: 'owner@example.com', BETTER_AUTH_URL: `http://localhost:${port}`, BETTER_AUTH_SECRET: 'only-for-tests-only-for-tests-only-for-tests' },
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => child.kill());
child.on('exit', (c) => process.exit(c ?? 0));
