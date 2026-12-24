import Link from 'next/link';
import { m } from '@/i18n';

export function AccountLink() {
  return <Link href="/sign-in" className="tool no-underline">{m.signIn}</Link>;
}
