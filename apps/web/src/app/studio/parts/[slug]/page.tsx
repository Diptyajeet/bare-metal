import Link from 'next/link';
import { notFound } from 'next/navigation';
import { gate } from '@/components/gate';
import { PlaceEditor } from '@/components/place-editor';
import { FactForm, FactRow, PartText, Review } from '@/components/studio-client';
import { atLeast } from '@/server/auth';
import { workingCopy } from '@/server/content';
import { getDb } from '@/server/db';

export default async function EditPart({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return gate('editor', async (me) => {
    const { release: r, states } = await workingCopy(await getDb());
    const p = r.parts.find((x) => x.slug === slug);
    if (!p) notFound();
    const boss = atLeast(me.role, 'reviewer');
    const light = { ...r, sources: [], facts: [], tours: [], parts: r.parts.map((x) => ({ ...x, simple: '', engineer: '', what: '', does: '' })) };
    return (
      <>
        <p className="text-sm"><Link href="/studio/parts">Parts</Link></p>
        <div className="flex flex-wrap items-center justify-between gap-4"><h1>{p.name}</h1><Review kind="part" id={p.slug} state={states.parts.get(p.slug)!} canApprove={boss} /></div>
        <p className="mt-1 text-sm text-soft">Visitors see your changes after they are approved and published.</p>
        <section className="mt-8" aria-labelledby="h-3d"><h2 id="h-3d" className="mb-3">In the 3D view</h2><PlaceEditor release={light} part={p} /></section>
        <section className="mt-12 max-w-2xl" aria-labelledby="h-t"><h2 id="h-t" className="mb-3">Text</h2><PartText part={p} sources={r.sources} /></section>
        <section className="mt-12" aria-labelledby="h-f"><h2 id="h-f" className="mb-3">Facts</h2><ul>{r.facts.filter((f) => f.part === p.slug).map((f) => <FactRow key={f.id} fact={f} sources={r.sources} state={states.facts.get(f.id)!} canApprove={boss} />)}</ul><h3 className="mt-6 mb-3">Add a fact</h3><FactForm part={p.slug} sources={r.sources} /></section>
      </>
    );
  });
}
