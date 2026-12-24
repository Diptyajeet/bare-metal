import { and, desc, eq } from 'drizzle-orm';
import type { Db } from './db';
import * as t from './db/schema';

/* Every function takes the user's id and uses it in the query itself. Someone else's item therefore looks exactly like a missing one. */
export const listGarage = (db: Db, userId: string) => db.select().from(t.garageItem).where(eq(t.garageItem.userId, userId)).orderBy(desc(t.garageItem.createdAt));
export async function addToGarage(db: Db, userId: string, item: { kind: 'view' | 'part'; ref: string; name: string; query: string }) {
  const have = await db.$count(t.garageItem, eq(t.garageItem.userId, userId));
  if (have >= 200) return null;
  const [row] = await db.insert(t.garageItem).values({ ...item, userId }).onConflictDoNothing().returning();
  return row ?? null;
}
export async function removeFromGarage(db: Db, userId: string, id: string) {
  return (await db.delete(t.garageItem).where(and(eq(t.garageItem.id, id), eq(t.garageItem.userId, userId))).returning({ id: t.garageItem.id })).length > 0;
}
export async function getNote(db: Db, userId: string, part: string) {
  const [n] = await db.select({ text: t.note.text }).from(t.note).where(and(eq(t.note.userId, userId), eq(t.note.part, part)));
  return n?.text ?? '';
}
export async function setNote(db: Db, userId: string, part: string, text: string) {
  if (!text.trim()) await db.delete(t.note).where(and(eq(t.note.userId, userId), eq(t.note.part, part)));
  else await db.insert(t.note).values({ userId, part, text }).onConflictDoUpdate({ target: [t.note.userId, t.note.part], set: { text, updatedAt: new Date() } });
}
/** Everything stored about one person, without secrets. */
export async function exportUser(db: Db, userId: string) {
  const [user] = await db.select({ name: t.user.name, email: t.user.email, role: t.user.role, createdAt: t.user.createdAt }).from(t.user).where(eq(t.user.id, userId));
  if (!user) return null;
  const mine = <T extends { userId: unknown }>(rows: T[]) => rows.map(({ userId: _, ...r }) => r);
  return {
    user, garage: mine(await listGarage(db, userId)), notes: mine(await db.select().from(t.note).where(eq(t.note.userId, userId))), corrections: mine(await db.select().from(t.correction).where(eq(t.correction.userId, userId))).map(({ decidedBy: _, ...c }) => c),
    passkeys: await db.select({ name: t.passkey.name, createdAt: t.passkey.createdAt }).from(t.passkey).where(eq(t.passkey.userId, userId)),
    sessions: await db.select({ createdAt: t.session.createdAt, expiresAt: t.session.expiresAt, ipAddress: t.session.ipAddress, userAgent: t.session.userAgent }).from(t.session).where(eq(t.session.userId, userId)),
  };
}
