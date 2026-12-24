import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { staffAccess, type Me } from '@/server/auth';
import type { Role } from '@/server/db/schema';

/** Every studio page asks here itself. A shared layout alone would not be checked again on each visit. */
export async function gate(min: Role, page: (me: Me) => Promise<ReactNode>): Promise<ReactNode> {
  const a = await staffAccess(min);
  if (a.ok) return page(a.me);
  if (a.reason === 'anonymous') redirect('/sign-in?next=/studio');
  if (a.reason === 'two-step') return <div className="prose-page"><h1>One more step</h1><p>The studio changes what every visitor reads, so it needs two-step sign-in.</p><p><Link href="/account" className="btn btn-main">Set it up</Link></p></div>;
  return <div className="prose-page"><h1>This page is not for your account</h1><p>The studio is for editors. If you should have access, ask the owner of this site.</p><p><Link href="/m4" className="btn btn-main">Back to the car</Link></p></div>;
}
