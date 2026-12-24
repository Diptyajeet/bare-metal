import { desc } from 'drizzle-orm';
import { gate } from '@/components/gate';
import { getDb } from '@/server/db';
import { auditLog } from '@/server/db/schema';

export default function Log() {
  return gate('editor', async () => {
    const list = await (await getDb()).select().from(auditLog).orderBy(desc(auditLog.id)).limit(200);
    return <><h1>Log</h1><p className="mt-2 text-soft">Every change, newest first. Entries cannot be edited here.</p><ul className="mt-6">{list.map((a) => <li key={a.id} className="border-t border-line py-2.5"><details><summary className="cursor-pointer"><span className="text-soft">{a.createdAt.toISOString().slice(0, 16).replace('T', ' ')}</span> {a.actor}: {a.action}, {a.target}</summary><pre className="mt-2 overflow-x-auto text-xs text-soft">{JSON.stringify({ before: a.before, after: a.after }, null, 1)}</pre></details></li>)}</ul>{!list.length && <p className="mt-6">Nothing yet.</p>}</>;
  });
}
