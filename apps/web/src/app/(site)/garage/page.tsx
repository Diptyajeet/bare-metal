import type { Metadata } from 'next';
import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { PAINTS, WHEELS, fromQuery } from '@bm/viewer/state';
import { RemoveItem } from '@/components/member-client';
import { requireUser } from '@/server/auth';
import { getDb } from '@/server/db';
import { note } from '@/server/db/schema';
import { listGarage } from '@/server/garage';
import { getRelease } from '@/server/release';

export const metadata: Metadata = { title: 'Garage' };
export default async function Garage() {
  const me = await requireUser();
  const db = await getDb();
  const r = await getRelease();
  const items = await listGarage(db, me.id);
  const notes = await db.select().from(note).where(eq(note.userId, me.id));
  const find = (s: string) => r.parts.find((p) => p.slug === s || p.oldSlugs?.includes(s));
  const cars = items.filter((i) => i.kind === 'view');
  const parts = items.filter((i) => i.kind === 'part');
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3"><h1>Your garage</h1><Link href="/account">Account settings</Link></div>
      <h2>Saved cars and views</h2>
      {cars.length ? <ul>{cars.map((i) => { const v = fromQuery(i.query); return (
        <li key={i.id} className="flex items-center gap-4 border-t border-line py-3"><span className="size-9 shrink-0 rounded-full border border-white/25" style={{ background: `#${PAINTS[v.paint].color.toString(16).padStart(6, '0')}` }} /><span className="min-w-0 flex-1"><Link href={`${i.ref}${i.query ? `?${i.query}` : ''}`} className="narrow text-lg">{i.name}</Link><span className="block text-sm text-soft">{PAINTS[v.paint].name}, {WHEELS[v.wheels].name.toLowerCase()} wheels</span></span><RemoveItem id={i.id} name={i.name} /></li>); })}</ul>
        : <p className="text-soft">Nothing saved yet. In the car view, open Settings and choose “Save view”.</p>}
      <h2>Bookmarked parts</h2>
      {parts.length ? <ul>{parts.map((i) => { const p = find(i.ref); return <li key={i.id} className="flex items-center gap-4 border-t border-line py-3"><span className="flex-1">{p ? <Link href={`/m4/${p.system}/${p.slug}`}>{p.name}</Link> : <>{i.name} <span className="text-faint">no longer shown</span></>}</span><RemoveItem id={i.id} name={i.name} /></li>; })}</ul>
        : <p className="text-soft">No parts yet. Every part page has a “Save to garage” button. You could start with <Link href="/m4/engine/turbo-front">the front turbocharger</Link>.</p>}
      <h2>Your notes</h2>
      {notes.length ? <ul>{notes.map((n) => { const p = find(n.part); return <li key={n.part} className="border-t border-line py-3">{p ? <Link href={`/m4/${p.system}/${p.slug}`} className="narrow">{p.name}</Link> : n.part}<p className="whitespace-pre-wrap text-soft">{n.text}</p></li>; })}</ul> : <p className="text-soft">Notes you write on part pages appear here. Only you can read them.</p>}
    </>
  );
}
