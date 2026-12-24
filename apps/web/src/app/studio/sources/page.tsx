import { gate } from '@/components/gate';
import { SourceForm } from '@/components/studio-client';
import { getDb } from '@/server/db';
import { source } from '@/server/db/schema';

export default function Sources() {
  return gate('editor', async () => {
    const list = await (await getDb()).select().from(source).orderBy(source.publisher, source.title);
    return <><h1>Sources</h1><h2 className="mt-8 mb-3">Add a source</h2><SourceForm /><h2 className="mt-10 mb-2">All sources</h2><ul>{list.map((s) => <li key={s.id} className="border-t border-line py-3"><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a><p className="text-sm text-soft">{s.publisher}, {s.published}. {s.official ? 'Official' : 'Independent'}. Checked {s.checked}. <span className="font-mono">{s.id}</span></p></li>)}</ul></>;
  });
}
