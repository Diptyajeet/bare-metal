import type { Metadata } from 'next';
import { PanelText } from '@/components/panel-text';
import { Facts } from '@/components/facts';
import { PartLink } from '@/components/part-client';
import { getRelease } from '@/server/release';

export const metadata: Metadata = { title: 'All parts' };
export default async function PartsPage() {
  const r = await getRelease();
  return (
    <PanelText id="parts">
      <section id="car"><h1>All parts</h1><p className="mt-3">Everything in the 3D view, as a list. {r.parts.length} parts in {r.systems.length} systems.</p></section>
      {r.systems.map((s) => (
        <section key={s.slug} aria-labelledby={`s-${s.slug}`}><details open={s.slug === 'engine'}><summary className="narrow cursor-pointer py-1 text-[1.2rem]" id={`s-${s.slug}`}>{s.name}</summary>
          <ul className="mt-1 border-l border-line pl-4">{r.parts.filter((p) => p.system === s.slug && !p.parent).map((p) => <li key={p.slug} id={p.slug} className="py-0.5"><PartLink slug={p.slug} system={p.system}>{p.name}</PartLink>
            {r.parts.some((k) => k.parent === p.slug) && <ul className="border-l border-line pl-4">{r.parts.filter((k) => k.parent === p.slug).map((k) => <li key={k.slug} className="py-0.5"><PartLink slug={k.slug} system={k.system}>{k.name}</PartLink></li>)}</ul>}</li>)}</ul></details></section>
      ))}
      <h2 className="mt-8">The whole car</h2>
      <div className="mt-2 space-y-8"><Facts release={r} part="car" /></div>
    </PanelText>
  );
}
