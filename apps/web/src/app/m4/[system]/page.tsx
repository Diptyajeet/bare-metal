import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Facts } from '@/components/facts';
import { PanelText } from '@/components/panel-text';
import { ApartButton, PartLink, StartButton } from '@/components/part-client';
import { FlowMark } from '@/components/tools';
import { getRelease } from '@/server/release';
import { FLOWS, type FlowKind } from '@bm/viewer/flow-style';

type Props = { params: Promise<{ system: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { system } = await params;
  const s = (await getRelease()).systems.find((x) => x.slug === system);
  return s ? { title: s.name, description: s.summary } : {};
}
export default async function SystemPage({ params }: Props) {
  const { system } = await params;
  const r = await getRelease();
  const s = r.systems.find((x) => x.slug === system);
  if (!s) notFound();
  const parts = r.parts.filter((p) => p.system === s.slug && !p.parent);
  const tours = r.tours.filter((t) => t.steps.some((x) => r.parts.find((p) => p.slug === x.part)?.system === s.slug));
  return (
    <PanelText id={s.slug}>
      <section>
        <h1>{s.name}</h1>
        <p className="mt-3 text-[1.05rem]">{s.summary}</p>
        <div className="mt-5 flex flex-wrap gap-2.5">{s.slug === 'engine' && <StartButton />}<ApartButton /></div>
      </section>
      {s.flows.length > 0 && (
        <section aria-labelledby="flows"><h2 id="flows" className="mb-2">What flows here</h2>
          <ul className="grid gap-1.5 text-[0.95rem] text-soft">{(s.flows as FlowKind[]).map((k) => <li key={k} className="flex items-center gap-3"><FlowMark kind={k} />{FLOWS[k].name}</li>)}</ul></section>
      )}
      <section aria-labelledby="parts"><h2 id="parts" className="mb-1">Parts</h2>
        <ul>{parts.map((p) => {
          const kids = r.parts.filter((k) => k.parent === p.slug);
          return <li key={p.slug} className="border-t border-line py-2.5"><PartLink slug={p.slug} system={p.system} className="narrow block text-[1.05rem] no-underline hover:underline">{p.name}</PartLink><p className="text-[0.92rem] text-soft">{p.what}{p.variant && ' Only on all-wheel-drive cars.'}</p>
            {kids.length > 0 && <ul className="mt-1 border-l border-line pl-3">{kids.map((k) => <li key={k.slug}><PartLink slug={k.slug} system={k.system} className="text-[0.95rem]">{k.name}</PartLink></li>)}</ul>}</li>;
        })}</ul></section>
      {tours.length > 0 && <section aria-labelledby="tours"><h2 id="tours" className="mb-2">Tours through this system</h2><ul>{tours.map((t) => <li key={t.slug}><Link href={`/m4/tours/${t.slug}`}>{t.name}</Link></li>)}</ul></section>}
      <Facts release={r} part={s.slug} />
    </PanelText>
  );
}
