import { MAX_UPLOAD, localStorage } from '@/server/storage';
import { readToken } from '@/server/tokens';
import { ORIGIN_FOR_UPLOADS } from '@/server/urls';

/** The local stand-in for the edge Worker's upload address. Same rules: a signed key, one file, a size limit. */
export async function PUT(r: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const [k, max] = (readToken(new URL(r.url).searchParams.get('token') ?? '', 'upload') ?? '').split(':');
  if (ORIGIN_FOR_UPLOADS || k !== key || !r.body) return new Response('Not found', { status: 404 });
  const limit = Math.min(Number(max), MAX_UPLOAD);
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of r.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > limit) return new Response('Too large', { status: 413 });
    parts.push(chunk);
  }
  try { await localStorage.write(key, Buffer.concat(parts)); } catch { return new Response('Already used', { status: 409 }); }
  return new Response(null, { status: 204 });
}
