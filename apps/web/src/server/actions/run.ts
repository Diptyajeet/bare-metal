import 'server-only';
import { z } from 'zod';
import { currentUser, staffAccess, type Me } from '../auth';
import { getDb, type Db } from '../db';
import type { Role } from '../db/schema';
import { allow } from '../limit';
import { report } from '../log';

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
const SAY = { anonymous: 'Please sign in first.', role: 'You do not have permission to do this.', 'two-step': 'Switch on two-step sign-in in your account first.' } as const;

/** Every change goes through here: who is asking, what they send, and how often. */
export async function run<S extends z.ZodType, T>(o: { role: Role; input: S; max?: number; per?: number; name: string }, raw: unknown, work: (x: { db: Db; me: Me; input: z.output<S> }) => Promise<Result<T>>): Promise<Result<T>> {
  let me: Me | null;
  if (o.role === 'member') {
    me = await currentUser();
    if (!me) return { ok: false, error: SAY.anonymous };
  } else {
    const a = await staffAccess(o.role);
    if (!a.ok) return { ok: false, error: SAY[a.reason] };
    me = a.me;
  }
  const input = o.input.safeParse(raw);
  if (!input.success) return { ok: false, error: input.error.issues.map((i) => `${i.path.length ? `${i.path.join(' ')}: ` : ''}${i.message}`).slice(0, 3).join('. ') };
  const db = await getDb();
  if (!(await allow(db, `${o.name}:${me.id}`, o.max ?? 60, o.per ?? 60))) return { ok: false, error: 'That was too often. Please wait a little and try again.' };
  try {
    return await work({ db, me, input: input.data });
  } catch (e) {
    if (e instanceof Error && e.name === 'Problems') return { ok: false, error: e.message };
    report.error(`action.${o.name}`, e);
    return { ok: false, error: 'Something went wrong on our side. Nothing was changed.' };
  }
}
export const done = { ok: true, data: undefined } as const;
export const ok = <T>(data: T) => ({ ok: true, data }) as const;
export const no = (error: string) => ({ ok: false, error }) as const;
