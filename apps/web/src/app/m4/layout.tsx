import { cookies } from 'next/headers';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { AccountLink } from '@/components/account-link';
import { Workbench, type Quality, type Units } from '@/components/workbench';
import { getRelease } from '@/server/release';

export default async function CarLayout({ children }: { children: ReactNode }) {
  await connection();
  const [r, jar] = await Promise.all([getRelease(), cookies()]);
  // the browser gets names, shapes and search words; the long texts arrive with each page
  const index = { ...r, sources: [], parts: r.parts.map((p) => ({ ...p, simple: '', engineer: '', why: undefined })), facts: r.facts.map((f) => ({ ...f, sources: [], note: undefined })) };
  const q = jar.get('quality')?.value;
  return (
    <Workbench release={index} account={<AccountLink />} units={(jar.get('units')?.value === 'imperial' ? 'imperial' : 'metric') as Units}
      quality={(['auto', 'ultra', 'high', 'medium', 'low', 'still'].includes(q ?? '') ? q : 'auto') as Quality}>
      {children}
    </Workbench>
  );
}
