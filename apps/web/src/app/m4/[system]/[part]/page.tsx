import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound, permanentRedirect } from 'next/navigation';
import { GEOMETRY_LABEL } from '@bm/shared';
import { demoFor } from '@/components/demo';
import { Facts } from '@/components/facts';
import { PanelText } from '@/components/panel-text';
import { Levels, PartLink, PlayButton } from '@/components/part-client';
import { PartActions } from '@/components/part-actions';
import { manifest } from '@/server/content';
import { getRelease } from '@/server/release';

type Props = { params: Promise<{ system: string; part: string }> };
async function find(params: Props['params']) {
  const { system, part } = await params;
  const r = await getRelease();
  const p = r.parts.find((x) => x.slug === part) ?? r.parts.find((x) => x.oldSlugs?.includes(part));
  return { r, p, moved: !!p && (p.slug !== part || p.system !== system) };
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { p } = await find(params);
  return p ? { title: p.name, description: `${p.what} ${p.does}` } : {};
}
export default async function PartPage({ params }: Props) {
  const { r, p, moved } = await find(params);
  if (!p) notFound();
  // links to renamed or moved parts keep working
  if (moved) permanentRedirect(`/m4/${p.system}/${p.slug}`);
  const demo = demoFor(p);
  const level = (await cookies()).get('level')?.value === 'engineer' ? 'engineer' : 'simple';
  const links = [...new Set([p.parent, ...p.links, ...r.parts.filter((x) => x.parent === p.slug).map((x) => x.slug)])].map((s) => r.parts.find((x) => x.slug === s)).filter((x) => !!x);
  return (
    <PanelText id={p.slug}>
      <article>
        <section>
          <h1>{p.name}</h1>
          <p className="mt-3 text-[1.08rem]">{p.what}</p>
          {p.variant && <p className="mt-2 text-sm text-mark">Only on all-wheel-drive cars.</p>}
        </section>
        <section aria-labelledby="does"><h2 id="does" className="mb-2">What it does</h2><p>{p.does}</p><PlayButton query={demo.query} label={demo.label} stopLabel="Stop" /></section>
        <section aria-labelledby="how"><h2 id="how" className="mb-1">How it works</h2><Levels first={level} simple={<p>{p.simple}</p>} engineer={<p>{p.engineer}</p>} /></section>
        {p.why && <section aria-labelledby="why"><h2 id="why" className="mb-2">Why it is built this way</h2><p>{p.why.text}</p></section>}
        {links.length > 0 && <section aria-labelledby="links"><h2 id="links" className="mb-2">Connected parts</h2><ul className="flex flex-wrap gap-x-5 gap-y-1">{links.map((l) => <li key={l.slug}><PartLink slug={l.slug} system={l.system} className="inline-block py-1">{l.name}</PartLink></li>)}</ul></section>}
        <div className="mt-8 space-y-8"><Facts release={r} part={p.slug} extra={[p.why?.source, ...(p.materials ?? []).map((x) => x.source)].filter((x) => !!x) as string[]} /></div>
        <section><p className="border-t border-line pt-3 text-sm text-faint">Shape in 3D: {GEOMETRY_LABEL[p.nodes.some((n) => manifest.nodes[n]?.licensed) ? 'licensed' : p.geometry]}</p><PartActions part={p.slug} path={`/m4/${p.system}/${p.slug}`} /></section>
      </article>
    </PanelText>
  );
}
