import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PanelText } from '@/components/panel-text';
import { TourPlayer } from '@/components/tour-player';
import { getRelease } from '@/server/release';

type Props = { params: Promise<{ tour: string }> };
const get = async (params: Props['params']) => { const { tour } = await params; const r = await getRelease(); return { r, t: r.tours.find((x) => x.slug === tour) }; };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { t } = await get(params); return t ? { title: t.name, description: t.summary } : {}; }
export default async function TourPage({ params }: Props) {
  const { r, t } = await get(params);
  if (!t) notFound();
  return (
    <PanelText id={t.slug}>
      <h1>{t.name}</h1><p className="mt-3 text-soft">{t.summary}</p>
      <Suspense><TourPlayer tour={t} names={Object.fromEntries(r.parts.map((p) => [p.slug, p.name]))} /></Suspense>
    </PanelText>
  );
}
