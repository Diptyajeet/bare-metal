import { and, eq } from 'drizzle-orm';
import Link from 'next/link';
import { currentUser } from '@/server/auth';
import { getDb } from '@/server/db';
import { garageItem } from '@/server/db/schema';
import { getNote } from '@/server/garage';
import { accountsOpen } from '@/server/mail';
import { PartTools } from './member-client';

export async function PartActions({ part, path }: { part: string; path: string }) {
  if (!accountsOpen()) return null;
  const me = await currentUser();
  if (!me) return <p className="mt-4 text-sm text-soft"><Link href={`/sign-in?next=${path}`}>Sign in</Link> to save this part, keep a private note or suggest a correction.</p>;
  const db = await getDb();
  const saved = await db.$count(garageItem, and(eq(garageItem.userId, me.id), eq(garageItem.kind, 'part'), eq(garageItem.ref, part)));
  return <PartTools key={part} part={part} saved={saved > 0} note={await getNote(db, me.id, part)} />;
}
