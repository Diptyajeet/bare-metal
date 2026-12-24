import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth-forms';

export const metadata: Metadata = { title: 'Choose a new password', referrer: 'no-referrer' };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <AuthForm mode={token ? 'reset' : 'forgot'} token={token} next="/garage" />;
}
