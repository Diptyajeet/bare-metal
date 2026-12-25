import type { Metadata } from 'next';
import { accountsOpen } from '@/server/mail';

export const metadata: Metadata = { title: 'Privacy' };
export default function Privacy() {
  const open = accountsOpen();
  return (
    <>
      <h1>Privacy</h1>
      <p>{open ? 'You can use everything except the garage without an account.' : 'Accounts are not open yet, so we do not ask for your name or email address.'} There are no ads, no trackers and no outside scripts.</p>
      <h2>Without an account</h2>
      <p>Your browser remembers three choices in cookies: units, picture quality and reading level. They stay on your device and are only used to show the page the way you like it.</p>
      <p>Like every website, the company that hosts this one sees your network address when it sends you a page.</p>
      {open && <>
      <h2>With an account</h2>
      <p>We store your name, your email address, a protected form of your password, your passkeys, what you save in your garage, your notes and the corrections you send. While you are signed in we also store your browser type and network address, so you can recognise a sign-in that was not you.</p>
      <p>Notes and saved cars are visible only to you. An editor can read the corrections you send.</p>
      <h2>Your data is yours</h2>
      <p>On your account page you can download everything as a file, or delete your account. Deleting removes your data at once and for good.</p>
      </>}
    </>
  );
}
