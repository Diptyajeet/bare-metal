import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-forms';
import { accountsOpen } from '@/server/mail';

export const metadata: Metadata = { title: 'Choose a new password', referrer: 'no-referrer' };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  if (!accountsOpen()) redirect('/sign-in');
  const { token } = await searchParams;
  return <AuthForm mode={token ? 'reset' : 'forgot'} token={token} next="/garage" />;
}
