'use client';
import { useState, useSyncExternalStore, useTransition } from 'react';

type R<T> = { ok: true; data: T } | { ok: false; error: string };
/** Runs a server action and keeps its message. */
export function useAction<A, T>(fn: (a: A) => Promise<R<T>>) {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const go = (a: A, then?: (d: T) => void) => start(async () => {
    setError(null); setSaved(false);
    const r = await fn(a).catch((): R<T> => ({ ok: false, error: 'No connection. Nothing was changed.' }));
    if (r.ok) { setSaved(true); then?.(r.data); } else setError(r.error);
  });
  return { go, busy, error, saved, clear: () => { setError(null); setSaved(false); } };
}
const never = () => () => {};
/** False until the page can react. Password forms wait for it, so that nothing is ever sent the wrong way. */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);
