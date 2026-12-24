import type { Metadata } from 'next';
import { desc, eq } from 'drizzle-orm';
import { DeleteAccount, Passkeys, SignOut, TwoStep } from '@/components/account-forms';
import { requireUser } from '@/server/auth';
import { getDb } from '@/server/db';
import { correction, passkey } from '@/server/db/schema';

export const metadata: Metadata = { title: 'Account' };
const STATE = { open: 'Waiting for an editor', accepted: 'Accepted', declined: 'Declined' } as const;
export default async function Account() {
  const me = await requireUser();
  const db = await getDb();
  const keys = await db.select({ id: passkey.id, name: passkey.name, at: passkey.createdAt }).from(passkey).where(eq(passkey.userId, me.id));
  const sent = await db.select().from(correction).where(eq(correction.userId, me.id)).orderBy(desc(correction.createdAt));
  return (
    <>
      <h1>Account</h1>
      <p className="text-soft">{me.name}, {me.email}{me.role !== 'member' && `. Role: ${me.role}`}</p>
      <SignOut />
      <h2>Two-step sign-in</h2><TwoStep on={me.twoFactor} />
      <h2>Passkeys</h2><Passkeys list={keys.map((k) => ({ id: k.id, name: k.name, added: (k.at ?? new Date()).toISOString().slice(0, 10) }))} />
      {sent.length > 0 && <><h2>Your corrections</h2><ul>{sent.map((c) => <li key={c.id} className="border-t border-line py-3"><p>{c.text}</p><p className="text-sm text-soft">{STATE[c.state]}{c.reply && `: ${c.reply}`}</p></li>)}</ul></>}
      <h2>Your data</h2>
      <p>Everything we store about you, as one file.</p>
      <p><a href="/api/export" download className="btn">Download my data</a></p>
      <DeleteAccount />
    </>
  );
}
