import { gate } from '@/components/gate';
import { PreviewLink, PublishForm, Rollback } from '@/components/studio-client';
import { validateRelease } from '@bm/content';
import { atLeast } from '@/server/auth';
import { activeRelease, listReleases, manifest, publishable, workingCopy } from '@/server/content';
import { getDb } from '@/server/db';

export default function Releases() {
  return gate('editor', async (me) => {
    const db = await getDb();
    const { release, held } = publishable(await workingCopy(db), (await activeRelease(db))?.snapshot ?? null);
    const problems = validateRelease(release, manifest);
    const list = await listReleases(db);
    return <><h1>Releases</h1><p className="mt-2 max-w-2xl text-soft">Publishing swaps the whole site to a new version at once. Older versions are kept, and going back is one click.</p>
      {held.length > 0 && <p className="mt-4 text-mark">{held.length} unapproved change{held.length > 1 ? 's' : ''} will be left out: {held.join(', ')}</p>}
      {problems.length > 0 && <ul className="mt-4 list-disc pl-5 text-bad">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
      <div className="mt-6 grid gap-8 sm:grid-cols-2">{atLeast(me.role, 'reviewer') ? <PublishForm blocked={problems.length > 0} /> : <p className="text-soft">A reviewer can publish.</p>}<PreviewLink /></div>
      <ul className="mt-10">{list.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-4 border-t border-line py-3"><span className="flex-1"><span className="narrow">Release {r.id}</span> {r.active && <span className="text-good">Visitors see this one</span>}<span className="block text-sm text-soft">{r.note}. {r.by ?? 'System'}, {r.createdAt.toISOString().slice(0, 16).replace('T', ' ')} UTC</span></span>{!r.active && me.role === 'owner' && <Rollback id={r.id} />}</li>)}</ul></>;
  });
}
