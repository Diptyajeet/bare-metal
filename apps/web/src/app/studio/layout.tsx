import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BRAND } from '@bm/shared';
import { atLeast, staffAccess } from '@/server/auth';

export const metadata: Metadata = { title: 'Studio' };
export default async function StudioLayout({ children }: { children: ReactNode }) {
  const a = await staffAccess('editor');
  const nav = [['', 'Overview'], ['/parts', 'Parts'], ['/sources', 'Sources'], ['/corrections', 'Corrections'], ['/files', 'Files'], ['/releases', 'Releases'], ['/log', 'Log'], ...(a.ok && atLeast(a.me.role, 'owner') ? [['/people', 'People']] : [])] as const;
  return (
    <div>
      <header className="flex min-h-[60px] flex-wrap items-center gap-x-5 border-b border-line px-5"><Link href="/m4" className="brand">{BRAND}</Link>
        {a.ok && <nav aria-label="Studio" className="flex flex-wrap">{nav.map(([h, n]) => <Link key={h} href={`/studio${h}`} className="tool no-underline">{n}</Link>)}</nav>}<Link href="/account" className="tool ml-auto no-underline">Account</Link></header>
      <main id="text" className="mx-auto max-w-5xl px-5 py-10">{children}</main>
    </div>
  );
}
