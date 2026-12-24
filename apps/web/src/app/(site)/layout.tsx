import Link from 'next/link';
import type { ReactNode } from 'react';
import { BRAND, NOTICE } from '@bm/shared';
import { AccountLink } from '@/components/account-link';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#text" className="btn btn-main fixed left-3 top-3 z-50 -translate-y-20 focus:translate-y-0">Skip to the text</a>
      <header className="flex h-[60px] items-center gap-5 border-b border-line px-5"><Link href="/m4" className="brand">{BRAND}</Link><nav aria-label="Main" className="ml-auto flex items-center gap-1"><Link href="/m4" className="tool no-underline">The car</Link><Link href="/search" className="tool hidden no-underline sm:inline-flex">Search</Link><AccountLink /></nav></header>
      <main id="text" className="prose-page w-full flex-1">{children}</main>
      <footer className="border-t border-line px-5 py-6 text-sm text-soft"><div className="mx-auto max-w-[44rem]"><p>{NOTICE}</p><p className="mt-2 flex gap-5"><Link href="/about">About</Link><Link href="/sources">Sources</Link><Link href="/privacy">Privacy</Link></p></div></footer>
    </div>
  );
}
