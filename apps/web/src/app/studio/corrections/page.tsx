import Link from 'next/link';
import { desc } from 'drizzle-orm';
import { gate } from '@/components/gate';
import { Decide } from '@/components/studio-client';
import { getDb } from '@/server/db';
import { correction } from '@/server/db/schema';

export default function Corrections() {
  return gate('editor', async () => {
    const list = await (await getDb()).select().from(correction).orderBy(desc(correction.createdAt)).limit(200);
    const open = list.filter((c) => c.state === 'open');
    const done = list.filter((c) => c.state !== 'open');
    return <><h1>Corrections</h1><p className="mt-2 text-soft">Accepting one does not change the text. Open the part, check the source yourself and edit it there.</p>
      <ul className="mt-6">{open.map((c) => <li key={c.id} className="border-t border-line py-4"><p><Link href={`/studio/parts/${c.part}`}>{c.part}</Link></p><p className="my-1 max-w-2xl whitespace-pre-wrap">{c.text}</p><p className="break-all text-sm text-soft">Source, not checked yet: <a href={c.url} rel="noreferrer nofollow" target="_blank">{c.url}</a></p><Decide id={c.id} /></li>)}</ul>
      {!open.length && <p>No open corrections.</p>}
      {done.length > 0 && <><h2 className="mt-10">Decided</h2><ul>{done.map((c) => <li key={c.id} className="border-t border-line py-3 text-soft">{c.part}: {c.text} <span className="text-faint">{c.state === 'accepted' ? 'Accepted' : 'Declined'}</span></li>)}</ul></>}</>;
  });
}
