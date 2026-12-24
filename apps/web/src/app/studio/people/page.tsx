import { gate } from '@/components/gate';
import { RoleSelect } from '@/components/studio-client';
import { getDb } from '@/server/db';
import { user } from '@/server/db/schema';

export default function People() {
  return gate('owner', async () => {
    const list = await (await getDb()).select().from(user).orderBy(user.name).limit(500);
    return <><h1>People</h1><p className="mt-2 text-soft">Editors write. Reviewers also approve and publish. The owner can do everything.</p><ul className="mt-6">{list.map((u) => <li key={u.id} className="flex flex-wrap items-center gap-4 border-t border-line py-3"><span className="flex-1">{u.name}<span className="block text-sm text-soft">{u.email}. Two-step sign-in {u.twoFactorEnabled ? 'on' : 'off'}</span></span><RoleSelect id={u.id} name={u.name} role={u.role} /></li>)}</ul></>;
  });
}
