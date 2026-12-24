import { cookies } from 'next/headers';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { AccountLink } from '@/components/account-link';
import { Workbench, type Quality, type Units } from '@/components/workbench';
import { currentUser } from '@/server/auth';
import { getReleaseInfo } from '@/server/release';

export default async function CarLayout({ children }: { children: ReactNode }) {
  await connection();
  const [{ snapshot: r, preview }, jar] = await Promise.all([getReleaseInfo(), cookies()]);
  const me = await currentUser();
  // the browser gets names, shapes and search words; the long texts arrive with each page
  const index = { ...r, sources: [], parts: r.parts.map((p) => ({ ...p, simple: '', engineer: '', why: undefined })), facts: r.facts.map((f) => ({ ...f, sources: [], note: undefined })) };
  const q = jar.get('quality')?.value;
  return (
    <Workbench release={index} account={<AccountLink />} member={!!me} preview={preview} units={(jar.get('units')?.value === 'imperial' ? 'imperial' : 'metric') as Units}
      quality={(['auto', 'ultra', 'high', 'medium', 'low', 'still'].includes(q ?? '') ? q : 'auto') as Quality}>
      {children}
    </Workbench>
  );
}
