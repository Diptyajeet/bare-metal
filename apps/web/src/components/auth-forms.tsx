'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { auth } from './auth-client';
import { Field, Say } from './form';
import { useReady } from './use-action';

type Mode = 'in' | 'up' | 'forgot' | 'reset' | 'code';
const text = (f: FormData, k: string) => String(f.get(k) ?? '');

export function AuthForm({ mode: first, next, token }: { mode: Mode; next: string; token?: string }) {
  const router = useRouter();
  const ready = useReady();
  const [mode, setMode] = useState(first);
  const [backup, setBackup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const enter = () => { router.push(next); router.refresh(); };
  const attempt = async (work: () => Promise<string | null | undefined>) => {
    setBusy(true); setError(null); setOk(null);
    try { const e = await work(); if (e) setError(e); } catch { setError('no connection.'); } finally { setBusy(false); }
  };
  const say = (e: { status?: number; code?: string; message?: string } | null) => !e ? null : e.status === 429 ? 'too many tries. Wait a minute.' : e.code === 'EMAIL_NOT_VERIFIED' ? 'confirm your address first. We have sent the message again.' : (e.message ?? 'something went wrong.');
  const submit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    void attempt(async () => {
      if (mode === 'in') {
        const r = await auth.signIn.email({ email: text(f, 'email'), password: text(f, 'password') });
        if (r.error) return say(r.error);
        if ((r.data as { twoFactorRedirect?: boolean }).twoFactorRedirect) setMode('code'); else enter();
      } else if (mode === 'up') {
        const r = await auth.signUp.email({ name: text(f, 'name'), email: text(f, 'email'), password: text(f, 'password'), callbackURL: next });
        if (r.error) return say(r.error);
        setOk('Almost done. We have sent you a message. Open the link in it to finish.');
      } else if (mode === 'forgot') {
        const r = await auth.requestPasswordReset({ email: text(f, 'email'), redirectTo: '/reset' });
        if (r.error) return say(r.error);
        // the same answer for every address, so nobody can find out who has an account
        setOk('If there is an account with this address, a message is on its way.');
      } else if (mode === 'reset') {
        const r = await auth.resetPassword({ newPassword: text(f, 'password'), token: token ?? '' });
        if (r.error) return say(r.error);
        router.push('/sign-in');
      } else {
        const code = text(f, 'code').trim();
        const r = backup ? await auth.twoFactor.verifyBackupCode({ code }) : await auth.twoFactor.verifyTotp({ code });
        if (r.error) return say(r.error);
        enter();
      }
      return null;
    });
  };
  const title = { in: 'Sign in', up: 'Create an account', forgot: 'Choose a new password', reset: 'Choose a new password', code: 'Enter your code' }[mode];
  const button = { in: 'Sign in', up: 'Create account', forgot: 'Send me a link', reset: 'Save password', code: 'Continue' }[mode];
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-2">{title}</h1>
      {mode === 'up' && <p className="mb-5 text-soft">With an account you can keep cars, parts and private notes. Everything else works without one.</p>}
      {mode === 'code' && <p className="mb-5 text-soft">{backup ? 'Use one of the backup codes you saved.' : 'Open your authenticator app and type the six digits.'}</p>}
      <form method="post" onSubmit={submit} className="mt-6 space-y-4">
        {mode === 'up' && <Field label="Name" name="name" autoComplete="name" required maxLength={80} />}
        {(mode === 'in' || mode === 'up' || mode === 'forgot') && <Field label="Email" name="email" type="email" autoComplete="username webauthn" required />}
        {(mode === 'in' || mode === 'up' || mode === 'reset') && <Field label={mode === 'reset' ? 'New password' : 'Password'} name="password" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={mode === 'in' ? 1 : 10} maxLength={128} hint={mode === 'in' ? undefined : 'At least 10 characters. A few unrelated words work well.'} />}
        {mode === 'code' && <Field key={String(backup)} label={backup ? 'Backup code' : 'Code'} name="code" inputMode={backup ? 'text' : 'numeric'} autoComplete="one-time-code" required autoFocus />}
        <button type="submit" className="btn btn-main w-full" disabled={!ready || busy}>{busy ? 'One moment' : button}</button>
        <Say error={error} ok={ok} />
      </form>
      {mode === 'in' && <button type="button" className="btn w-full" disabled={!ready || busy} onClick={() => void attempt(async () => { const r = await auth.signIn.passkey(); if (r?.error) return 'the passkey was not accepted.'; enter(); return null; })}>Use a passkey</button>}
      <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {mode === 'in' && <><Link href="/sign-up">Create an account</Link><button type="button" className="underline" onClick={() => { setMode('forgot'); setError(null); }}>Forgot your password?</button></>}
        {mode === 'up' && <Link href="/sign-in">I have an account</Link>}
        {mode === 'forgot' && <button type="button" className="underline" onClick={() => setMode('in')}>Back to sign in</button>}
        {mode === 'code' && <button type="button" className="underline" onClick={() => setBackup(!backup)}>{backup ? 'Use the app instead' : 'Use a backup code'}</button>}
      </p>
    </div>
  );
}
