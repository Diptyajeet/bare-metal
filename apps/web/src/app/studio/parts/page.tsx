import Link from 'next/link';
import { gate } from '@/components/gate';
import { workingCopy } from '@/server/content';
import { getDb } from '@/server/db';

const NAME = { draft: 'Draft', review: 'Waiting for review', approved: '' } as const;
export default async function Parts({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  return gate('editor', async () => {
    const { release: r, states } = await workingCopy(await getDb());
    const open = (slug: string) => states.parts.get(slug) !== 'approved' || r.facts.some((f) => f.part === slug && states.facts.get(f.id) !== 'approved');
    const list = r.parts.filter((p) => show !== 'open' || open(p.slug));
    return (
      <>
        <h1>Parts</h1><p className="mt-2 flex gap-5"><Link href="/studio/parts" aria-current={show !== 'open' ? 'page' : undefined}>All</Link><Link href="/studio/parts?show=open" aria-current={show === 'open' ? 'page' : undefined}>Waiting for approval</Link></p>
        {!list.length && <p className="mt-6 text-soft">Nothing waits for approval.</p>}
        {r.systems.map((s) => { const l = list.filter((p) => p.system === s.slug); return l.length > 0 && <section key={s.slug} className="mt-8"><h2>{s.name}</h2><ul className="mt-2 grid gap-x-8 sm:grid-cols-2">{l.map((p) => <li key={p.slug} className="flex justify-between border-t border-line py-2"><Link href={`/studio/parts/${p.slug}`}>{p.name}</Link><span className="text-sm text-mark">{NAME[states.parts.get(p.slug)!] || (open(p.slug) ? 'Facts changed' : '')}</span></li>)}</ul></section>; })}
      </>
    );
  });
}
