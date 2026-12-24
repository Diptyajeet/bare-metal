import type { Metadata } from 'next';
import Link from 'next/link';
import { PanelText } from '@/components/panel-text';
import { getRelease } from '@/server/release';

export const metadata: Metadata = { title: 'Tours' };
export default async function Tours() {
  const { tours } = await getRelease();
  return (
    <PanelText id="tours">
      <h1>Tours</h1>
      <p className="mt-3">Each tour follows one idea through the car. You can stop, turn the model and carry on at any step.</p>
      <ul className="mt-6">{tours.map((t) => <li key={t.slug} className="border-t border-line py-4"><Link href={`/m4/tours/${t.slug}`} className="narrow text-[1.3rem] no-underline hover:underline">{t.name}</Link><p className="mt-1 text-soft">{t.summary} {t.steps.length} steps.</p></li>)}</ul>
    </PanelText>
  );
}
