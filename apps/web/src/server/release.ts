import 'server-only';
import type { Release } from '@bm/shared';
import { eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { workingCopy } from './content';
import { getDb } from './db';
import { release } from './db/schema';
import { readToken } from './tokens';

const kept = globalThis as unknown as { bmRelease?: { id: number; snapshot: Release } };

/** What visitors see: one complete release, never a mixture. Drafts appear only with a signed preview link. */
export const getReleaseInfo = cache(async (): Promise<{ id: number; snapshot: Release; preview: boolean }> => {
  const db = await getDb();
  const token = (await cookies()).get('preview')?.value;
  if (token && readToken(token, 'preview')) return { id: 0, snapshot: (await workingCopy(db)).release, preview: true };
  const [now] = await db.select({ id: release.id }).from(release).where(eq(release.active, true)).limit(1);
  if (!now) throw new Error('No release has been published');
  if (kept.bmRelease?.id !== now.id) {
    const [row] = await db.select({ id: release.id, snapshot: release.snapshot }).from(release).where(eq(release.id, now.id));
    kept.bmRelease = row!;
  }
  return { ...kept.bmRelease!, preview: false };
});
export const getRelease = async () => (await getReleaseInfo()).snapshot;
