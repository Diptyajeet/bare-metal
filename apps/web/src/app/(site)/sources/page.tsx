import type { Metadata } from 'next';
import { getRelease } from '@/server/release';

export const metadata: Metadata = { title: 'Sources' };
export default async function Sources() {
  const { sources, facts } = await getRelease();
  return (
    <>
      <h1>Sources</h1>
      <p>These are all the documents behind the facts. We read them and wrote our own text. Their pictures are not used here.</p>
      <ul className="space-y-5">{sources.map((s) => <li key={s.id} className="border-t border-line pt-4"><a href={s.url} rel="noreferrer" target="_blank" className="narrow text-lg">{s.title}</a><p className="text-sm text-soft">{s.publisher}, {s.published}. {s.official ? 'Official.' : 'Independent.'} Checked on {s.checked}. Used for {facts.filter((f) => f.sources.includes(s.id)).length} facts.</p></li>)}</ul>
    </>
  );
}
