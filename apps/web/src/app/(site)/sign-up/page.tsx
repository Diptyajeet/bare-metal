import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-forms';
import { safeNext } from '@/server/safe-next';
import { currentUser } from '@/server/auth';

export const metadata: Metadata = { title: 'Create an account' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await currentUser()) redirect(next);
  return <AuthForm mode="up" next={next} />;
}
