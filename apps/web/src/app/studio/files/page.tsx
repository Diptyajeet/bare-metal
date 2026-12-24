import { desc } from 'drizzle-orm';
import { gate } from '@/components/gate';
import { Upload } from '@/components/studio-client';
import { getDb } from '@/server/db';
import { modelPackage, upload } from '@/server/db/schema';

const STATE = { waiting: 'Not finished', checking: 'Being checked', ready: 'Passed the checks', rejected: 'Not accepted' } as const;
export default function Files() {
  return gate('editor', async () => {
    const db = await getDb();
    const packs = await db.select().from(modelPackage);
    const ups = await db.select().from(upload).orderBy(desc(upload.createdAt)).limit(50);
    return <><h1>Files</h1><h2 className="mt-8 mb-2">Upload a model</h2><p className="mb-4 max-w-2xl text-soft">Files stay private. This checks the file and its object names. To put a new model on the site, run the import tool described in docs/OWNER_TODO.md.</p><Upload />
      <ul className="mt-6">{ups.map((u) => <li key={u.id} className="border-t border-line py-3">{u.name} <span className={u.state === 'rejected' ? 'text-bad' : 'text-soft'}>{STATE[u.state]}</span>{(u.report ?? []).map((x) => <span key={x} className="block text-sm text-soft">{x}</span>)}</li>)}</ul>
      <h2 className="mt-10 mb-2">On the site now</h2><table className="facts"><thead><tr><th scope="col">Package</th><th scope="col">Size</th><th scope="col">Triangles</th><th scope="col">Rights</th></tr></thead><tbody>{packs.map((p) => <tr key={p.name}><th scope="row">{p.name}</th><td>{(p.bytes / 1e6).toFixed(2)} MB</td><td>{p.triangles.toLocaleString('en-GB')}</td><td>{p.licence}</td></tr>)}</tbody></table></>;
  });
}
