const enc = new TextEncoder();
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Reads the same signed messages that apps/web/src/server/tokens.ts writes. */
export async function readToken(token: string | null, purpose: string, secret: string): Promise<string | null> {
  const [body, sig] = (token ?? '').split('.');
  if (!body || !sig || !secret) return null;
  try {
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    if (!(await crypto.subtle.verify('HMAC', key, bytes(sig), enc.encode(body)))) return null;
    const [p, data, end] = JSON.parse(new TextDecoder().decode(bytes(body))) as [string, string, number];
    return p === purpose && end > Date.now() / 1000 ? data : null;
  } catch { return null; }
}
