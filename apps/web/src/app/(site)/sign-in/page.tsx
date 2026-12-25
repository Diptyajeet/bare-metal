import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-forms';
import { safeNext } from '@/server/safe-next';
import { currentUser } from '@/server/auth';
import { accountsOpen } from '@/server/mail';

export const metadata: Metadata = { title: 'Sign in' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!accountsOpen()) return <><h1>Accounts are not open yet</h1><p>Everything about the car works without one. Saving parts and keeping notes will come later.</p><p><Link href="/m4" className="btn btn-main">Go to the car</Link></p></>;
  const next = safeNext((await searchParams).next);
  if (await currentUser()) redirect(next);
  return <AuthForm mode="in" next={next} />;
}
