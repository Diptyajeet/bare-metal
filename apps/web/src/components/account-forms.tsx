'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { encode } from 'uqr';
import { auth } from './auth-client';
import { Field, Say } from './form';
import { useReady } from './use-action';

function useTry() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  return { busy, error, ok, run: async (work: () => Promise<{ error?: { message?: string } | null } | undefined | void>, done?: string) => {
    setBusy(true); setError(null); setOk(null);
    try { const r = await work(); if (r?.error) setError(r.error.message ?? 'something went wrong.'); else if (done) setOk(done); } catch { setError('no connection.'); } finally { setBusy(false); }
  } };
}
function Qr({ text }: { text: string }) {
  const { data, size } = encode(text, { border: 3 });
  return <svg viewBox={`0 0 ${size} ${size}`} width="190" height="190" role="img" aria-label="QR code for your authenticator app" shapeRendering="crispEdges"><rect width={size} height={size} fill="#fff" /><path fill="#000" d={data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join('')} /></svg>;
}

export function TwoStep({ on }: { on: boolean }) {
  const router = useRouter();
  const ready = useReady();
  const t = useTry();
  const [setup, setSetup] = useState<{ uri: string; codes: string[] } | null>(null);
  if (setup) return (
    <form method="post" className="space-y-4" onSubmit={(e) => { e.preventDefault(); const code = String(new FormData(e.currentTarget).get('code')).trim(); void t.run(async () => { const r = await auth.twoFactor.verifyTotp({ code }); if (!r.error) { setSetup(null); router.refresh(); } return r; }); }}>
      <p>1. Scan this with an authenticator app, or type the key into it.</p>
      <Qr text={setup.uri} />
      <p className="break-all font-mono text-sm" data-testid="totp-key">{new URL(setup.uri).searchParams.get('secret')}</p>
      <p>2. Keep these backup codes somewhere safe. Each works once, if you lose your phone.</p>
      <ul className="grid grid-cols-2 gap-x-6 font-mono text-sm">{setup.codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <Field label="3. Type the six digits the app shows" name="code" inputMode="numeric" autoComplete="one-time-code" required />
      <button type="submit" className="btn btn-main" disabled={t.busy}>Switch it on</button><Say error={t.error} />
    </form>
  );
  return (
    <form method="post" className="space-y-3" onSubmit={(e) => { e.preventDefault(); const password = String(new FormData(e.currentTarget).get('password')); void t.run(async () => {
      if (on) { const r = await auth.twoFactor.disable({ password }); if (!r.error) router.refresh(); return r; }
      const r = await auth.twoFactor.enable({ password });
      if (r.data && 'totpURI' in r.data) setSetup({ uri: r.data.totpURI, codes: r.data.backupCodes });
      return r;
    }); }}>
      <p className="text-soft">{on ? 'On. You are asked for a code when you sign in.' : 'Off. A code from your phone protects you when someone learns your password. Editors must have it on.'}</p>
      <Field label="Your password" name="password" type="password" autoComplete="current-password" required />
      <button type="submit" className="btn" disabled={!ready || t.busy}>{on ? 'Switch it off' : 'Set it up'}</button><Say error={t.error} ok={t.ok} />
    </form>
  );
}
export function Passkeys({ list }: { list: { id: string; name: string | null; added: string }[] }) {
  const router = useRouter();
  const ready = useReady();
  const t = useTry();
  return (
    <div className="space-y-3">
      <p className="text-soft">Sign in with your fingerprint, face or device PIN. No password to remember or to steal.</p>
      {list.length > 0 && <ul className="divide-y divide-line border-y border-line">{list.map((p) => <li key={p.id} className="flex items-center justify-between py-2"><span>{p.name || 'Passkey'} <span className="text-sm text-faint">added {p.added}</span></span><button type="button" className="btn" disabled={t.busy} aria-label={`Remove ${p.name || 'passkey'} added ${p.added}`} onClick={() => void t.run(async () => { const r = await auth.passkey.deletePasskey({ id: p.id }); router.refresh(); return r; })}>Remove</button></li>)}</ul>}
      <button type="button" className="btn" disabled={!ready || t.busy} onClick={() => void t.run(async () => { const r = await auth.passkey.addPasskey({ name: 'This device' }); router.refresh(); return r?.error ? { error: { message: 'this device did not finish it.' } } : undefined; }, 'Passkey added.')}>Add a passkey</button><Say error={t.error} ok={t.ok} />
    </div>
  );
}
export function SignOut() {
  const router = useRouter();
  const ready = useReady();
  return <button type="button" className="btn" disabled={!ready} onClick={() => void auth.signOut().then(() => { router.push('/m4'); router.refresh(); })}>Sign out</button>;
}
export function DeleteAccount() {
  const router = useRouter();
  const ready = useReady();
  const t = useTry();
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="btn btn-bad" disabled={!ready} onClick={() => setOpen(true)}>Delete my account</button>;
  return (
    <form method="post" className="space-y-3" onSubmit={(e) => { e.preventDefault(); const password = String(new FormData(e.currentTarget).get('password')); void t.run(async () => { const r = await auth.deleteUser({ password }); if (!r.error) { router.push('/m4'); router.refresh(); } return r; }); }}>
      <p>This removes your garage, notes, corrections and passkeys for good. It cannot be undone.</p>
      <Field label="Your password" name="password" type="password" autoComplete="current-password" required />
      <div className="flex gap-3"><button type="submit" className="btn btn-bad" disabled={t.busy}>Delete everything</button><button type="button" className="btn" onClick={() => setOpen(false)}>Keep my account</button></div><Say error={t.error} />
    </form>
  );
}
