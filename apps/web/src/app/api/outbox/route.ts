import { timingSafeEqual } from 'node:crypto';
import { getDb } from '@/server/db';
import { drain } from '@/server/outbox';

/** Called by a timer in production, in case a server stopped before it could send its events. */
export async function POST(r: Request) {
  const want = Buffer.from(`Bearer ${process.env['CRON_SECRET'] ?? ''}`);
  const got = Buffer.from(r.headers.get('authorization') ?? '');
  if (!process.env['CRON_SECRET'] || want.length !== got.length || !timingSafeEqual(want, got)) return new Response('Not found', { status: 404 });
  return Response.json({ sent: await drain(await getDb()) });
}
