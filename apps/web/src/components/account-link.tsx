import Link from 'next/link';
import { m } from '@/i18n';
import { atLeast, currentUser } from '@/server/auth';

export async function AccountLink() {
  const me = await currentUser();
  if (!me) return <Link href="/sign-in" className="tool no-underline">{m.signIn}</Link>;
  return <>{atLeast(me.role, 'editor') && <Link href="/studio" className="tool hidden no-underline sm:inline-flex">Studio</Link>}<Link href="/garage" className="tool no-underline">{m.garage}</Link></>;
}
