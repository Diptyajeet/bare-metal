import Link from 'next/link';
import { eq, ne } from 'drizzle-orm';
import { validateRelease } from '@bm/content';
import { notPublished } from '@bm/content/facts-gaps';
import { gate } from '@/components/gate';
import { PreviewLink } from '@/components/studio-client';
import { manifest, workingCopy } from '@/server/content';
import { getDb } from '@/server/db';
import { correction, fact, part } from '@/server/db/schema';

export default function Overview() {
  return gate('editor', async () => {
    const db = await getDb();
    const { release: r } = await workingCopy(db);
    const problems = validateRelease(r, manifest);
    const [parts, facts, open] = [await db.$count(part, ne(part.state, 'approved')), await db.$count(fact, ne(fact.state, 'approved')), await db.$count(correction, eq(correction.state, 'open'))];
    const has = (p: string) => r.facts.filter((f) => f.part === p).length;
    return (
      <>
        <h1>Overview</h1>
        <p className="mt-2 text-soft">{parts + facts ? <><Link href="/studio/parts?show=open">{parts + facts} changes</Link> wait for approval. </> : 'Nothing waits for approval. '}{open ? <Link href="/studio/corrections">{open} corrections are open.</Link> : 'No open corrections.'}</p>
        <div className="mt-5"><PreviewLink /></div>
        <h2 className="mt-10 mb-2">Before the next release</h2>
        {problems.length ? <ul className="list-disc pl-5 text-bad">{problems.map((p) => <li key={p}>{p}</li>)}</ul> : <p className="text-good">Everything needed is there. You can publish.</p>}
        <h2 className="mt-10 mb-2">Coverage</h2>
        <p className="mb-3 text-soft">A part without facts is fine when nothing has been published about it. Write that down as a gap, so nobody searches twice.</p>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Coverage table"><table className="facts min-w-[640px]"><thead><tr><th scope="col">System</th><th scope="col">Parts</th><th scope="col">With objects</th><th scope="col">Facts</th><th scope="col">Known gaps</th><th scope="col">No facts and no gap noted</th></tr></thead><tbody>
          {r.systems.map((s) => { const l = r.parts.filter((p) => p.system === s.slug); const bare = l.filter((p) => !has(p.slug) && !notPublished[p.slug]); return <tr key={s.slug}><th scope="row">{s.name}</th><td>{l.length}</td><td>{l.filter((p) => p.nodes.length).length}</td><td>{l.reduce((n, p) => n + has(p.slug), has(s.slug))}</td><td>{l.reduce((n, p) => n + (notPublished[p.slug]?.length ?? 0), 0)}</td><td>{bare.length ? <details><summary>{bare.length}</summary>{bare.map((p) => <Link key={p.slug} href={`/studio/parts/${p.slug}`} className="block py-1 text-sm">{p.name}</Link>)}</details> : 0}</td></tr>; })}
        </tbody></table></div>
      </>
    );
  });
}
