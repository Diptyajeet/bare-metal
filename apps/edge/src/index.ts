import { readToken } from './token.ts';

type Event = { id: number; kind: string; release?: number; snapshot?: unknown };
export interface Env { MODELS: R2Bucket; PRIVATE: R2Bucket; EVENTS: Queue<Event>; WEB_ORIGIN: string; EDGE_SECRET: string }

const no = () => new Response('Not found', { status: 404 });
const service = async (r: Request, env: Env) => (await readToken(r.headers.get('authorization')?.replace(/^Bearer /, '') ?? null, 'service', env.EDGE_SECRET)) !== null;

export default {
  async fetch(r, env, ctx): Promise<Response> {
    const url = new URL(r.url);
    const [, area, name = ''] = url.pathname.split('/');
    const cors = { 'access-control-allow-origin': env.WEB_ORIGIN, vary: 'origin' };
    if (r.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET, PUT', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });

    // Public 3D files. The name contains a hash of the content, so a copy can be kept for ever.
    if (area === 'packages' && (r.method === 'GET' || r.method === 'HEAD')) {
      if (!/^[a-z-]+\.[0-9a-f]{12}\.glb$/.test(name)) return no();
      const cache = (caches as unknown as { default: Cache }).default;
      const hit = await cache.match(url.origin + url.pathname);
      if (hit) return hit;
      const o = await env.MODELS.get(name);
      if (!o) return no();
      const res = new Response(o.body, { headers: { ...cors, 'content-type': 'model/gltf-binary', 'cache-control': 'public, max-age=31536000, immutable', etag: o.httpEtag, 'x-content-type-options': 'nosniff' } });
      ctx.waitUntil(cache.put(url.origin + url.pathname, res.clone()));
      return res;
    }
    // One file per signed address, no larger than agreed.
    if (area === 'upload' && r.method === 'PUT') {
      const [key, max] = ((await readToken(url.searchParams.get('token'), 'upload', env.EDGE_SECRET)) ?? '').split(':');
      if (!key || key !== name || !r.body) return no();
      const size = Number(r.headers.get('content-length'));
      if (!size) return new Response('Length needed', { status: 411, headers: cors });
      if (size > Number(max)) return new Response('Too large', { status: 413, headers: cors });
      const saved = await env.PRIVATE.put(`uploads/${key}`, r.body, { onlyIf: { etagDoesNotMatch: '*' } });
      return new Response(saved ? null : 'Already used', { status: saved ? 204 : 409, headers: cors });
    }
    if (area === 'private' && (await service(r, env))) {
      if (r.method === 'DELETE') { await env.PRIVATE.delete(`uploads/${name}`); return new Response(null, { status: 204 }); }
      const o = r.method === 'GET' ? await env.PRIVATE.get(`uploads/${name}`) : null;
      return o ? new Response(o.body, { headers: { 'cache-control': 'no-store' } }) : no();
    }
    // the copies kept by the queue below, for restoring a lost database
    if (area === 'releases' && r.method === 'GET' && /^\d+$/.test(name) && (await service(r, env))) {
      const o = await env.PRIVATE.get(`releases/${name}.json`);
      return o ? new Response(o.body, { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }) : no();
    }
    if (area === 'events' && r.method === 'POST' && (await service(r, env))) {
      const e = await r.json<Event>();
      // a queue message holds 128 KB, so the content itself waits in storage
      if (e.snapshot) await env.PRIVATE.put(`incoming/${e.id}.json`, JSON.stringify(e.snapshot));
      await env.EVENTS.send({ id: e.id, kind: e.kind, release: e.release });
      return new Response(null, { status: 202 });
    }
    return no();
  },

  /** Keeps a copy of every published release. The same event may arrive twice; the second time changes nothing. */
  async queue(batch, env): Promise<void> {
    for (const m of batch.messages) {
      const { id, kind, release } = m.body;
      try {
        if (kind === 'release.published' && release) {
          const o = await env.PRIVATE.get(`incoming/${id}.json`);
          if (o) {
            await env.PRIVATE.put(`releases/${release}.json`, await o.arrayBuffer(), { httpMetadata: { contentType: 'application/json' } });
            await env.PRIVATE.delete(`incoming/${id}.json`);
          }
        }
        m.ack();
      } catch (e) {
        console.error(JSON.stringify({ level: 'error', name: 'queue', id, message: String(e) }));
        m.retry({ delaySeconds: 10 * m.attempts });
      }
    }
  },
} satisfies ExportedHandler<Env, Event>;
