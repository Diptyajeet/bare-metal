import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { unstable_startWorker } from 'wrangler';

vi.mock('server-only', () => ({}));
const { makeToken } = await import('../../web/src/server/tokens');
const SECRET = 'edge-test-secret-edge-test-secret-1234';
let w: Awaited<ReturnType<typeof unstable_startWorker>>;
beforeAll(async () => {
  w = await unstable_startWorker({ config: path.resolve(import.meta.dirname, '../wrangler.jsonc'), bindings: { EDGE_SECRET: { type: 'plain_text', value: SECRET } }, dev: { server: { port: 0 }, inspector: false, persist: false, logLevel: 'error' } });
  await w.ready;
}, 60000);
afterAll(() => w?.dispose());

const service = (key = SECRET) => ({ authorization: `Bearer ${makeToken('service', 'web', 60, key)}` });
const KEY = '11111111-1111-4111-8111-111111111111';
describe('edge worker', () => {
  it('takes one signed upload, once, within its size, and shows it only to the app', async () => {
    const at = (k: string, max: number, secret = SECRET) => `http://edge/upload/${k}?token=${makeToken('upload', `${KEY}:${max}`, 60, secret)}`;
    const put = (u: string, body: string) => w.fetch(u, { method: 'PUT', body });
    expect((await put(at(KEY, 100, 'wrong-secret-wrong-secret-wrong-secret'), 'x')).status).toBe(404);
    expect((await put(at('22222222-2222-4222-8222-222222222222', 100), 'x')).status).toBe(404);
    expect((await put(at(KEY, 3), 'too long')).status).toBe(413);
    expect((await put(at(KEY, 100), 'hello')).status).toBe(204);
    expect((await put(at(KEY, 100), 'again')).status).toBe(409);
    expect((await w.fetch(`http://edge/private/${KEY}`)).status).toBe(404);
    expect(await (await w.fetch(`http://edge/private/${KEY}`, { headers: service() })).text()).toBe('hello');
  });
  it('keeps a copy of a release, through the queue', async () => {
    const send = () => w.fetch('http://edge/events', { method: 'POST', headers: service(), body: JSON.stringify({ id: 7, kind: 'release.published', release: 3, snapshot: { hello: 1 } }) });
    expect((await w.fetch('http://edge/events', { method: 'POST', body: '{}' })).status).toBe(404);
    expect((await send()).status).toBe(202);
    expect((await send()).status).toBe(202);
    expect((await w.fetch('http://edge/releases/3')).status).toBe(404);
    await expect.poll(async () => { const r = await w.fetch('http://edge/releases/3', { headers: service() }); return r.ok ? r.json() : null; }, { timeout: 15000 }).toEqual({ hello: 1 });
  });
  it('gives no hint about missing or badly named files', async () => {
    for (const p of ['packages/body.000000000000.glb', 'packages/..%2Fsecret', 'private/x', '']) expect((await w.fetch(`http://edge/${p}`)).status).toBe(404);
  });
});
