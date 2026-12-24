'use server';
import { slug } from '@bm/shared';
import { fromQuery, toQuery } from '@bm/viewer/state';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import * as t from '../db/schema';
import { addToGarage, removeFromGarage, setNote } from '../garage';
import { getRelease } from '../release';
import { done, no, run } from './run';

const known = async (part: string) => (await getRelease()).parts.find((p) => p.slug === part);

export async function savePart(raw: { part: string }) {
  return run({ role: 'member', name: 'garage.add', input: z.object({ part: slug }) }, raw, async ({ db, me, input }) => {
    const p = await known(input.part);
    if (!p) return no('This part no longer exists.');
    await addToGarage(db, me.id, { kind: 'part', ref: p.slug, name: p.name, query: '' });
    revalidatePath('/garage');
    return done;
  });
}
export async function saveView(raw: { name: string; path: string; query: string }) {
  return run({ role: 'member', name: 'garage.add', input: z.object({ name: z.string().trim().min(1, 'Give it a name').max(80), path: z.string().regex(/^\/m4(\/[a-z0-9-]+){0,2}$/), query: z.string().max(600) }) }, raw, async ({ db, me, input }) => {
    // read and write the view again, so that only known settings are stored
    const row = await addToGarage(db, me.id, { kind: 'view', ref: input.path, name: input.name, query: toQuery(fromQuery(input.query)) });
    if (!row) return no('Your garage is full. Remove something first.');
    revalidatePath('/garage');
    return done;
  });
}
export async function removeItem(raw: { id: string }) {
  return run({ role: 'member', name: 'garage.remove', input: z.object({ id: z.uuid() }) }, raw, async ({ db, me, input }) => {
    if (!(await removeFromGarage(db, me.id, input.id))) return no('Not found.');
    revalidatePath('/garage');
    return done;
  });
}
export async function saveNote(raw: { part: string; text: string }) {
  return run({ role: 'member', name: 'note', input: z.object({ part: slug, text: z.string().max(4000) }) }, raw, async ({ db, me, input }) => {
    if (!(await known(input.part))) return no('This part no longer exists.');
    await setNote(db, me.id, input.part, input.text);
    return done;
  });
}
export async function suggestCorrection(raw: { part: string; text: string; url: string }) {
  return run({ role: 'member', name: 'correction', max: 10, per: 86400, input: z.object({ part: slug, text: z.string().trim().min(10, 'Please describe it in a few more words').max(2000), url: z.url({ protocol: /^https$/, error: 'Add the full https address of your source' }).max(500) }) }, raw, async ({ db, me, input }) => {
    if (!(await known(input.part))) return no('This part no longer exists.');
    await db.insert(t.correction).values({ ...input, userId: me.id });
    return done;
  });
}
