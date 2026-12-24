import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATA } from './db';

let local: string | undefined;
/** The secret comes from the environment. On your own computer a random one is made once and kept in .data, which git ignores. */
export function secret(): string {
  const s = process.env['BETTER_AUTH_SECRET'];
  if (s) { if (s.length < 32) throw new Error('BETTER_AUTH_SECRET must be at least 32 characters'); return s; }
  if (process.env['DATABASE_URL'] || process.env['VERCEL']) throw new Error('Set BETTER_AUTH_SECRET. See .env.example.');
  if (local) return local;
  const file = path.join(DATA, 'secret');
  fs.mkdirSync(DATA, { recursive: true });
  try { fs.writeFileSync(file, randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 }); } catch { /* already there */ }
  return (local = fs.readFileSync(file, 'utf8'));
}
const mac = (body: string, key: string) => createHmac('sha256', key).update(body).digest('base64url');

/** A short signed message with an end time. It proves permission without a database lookup. */
export function makeToken(purpose: string, data: string, seconds: number, key = secret()) {
  const body = Buffer.from(JSON.stringify([purpose, data, Math.floor(Date.now() / 1000) + seconds])).toString('base64url');
  return `${body}.${mac(body, key)}`;
}
export function readToken(token: string, purpose: string, key = secret()): string | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const want = Buffer.from(mac(body, key));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const [p, data, end] = JSON.parse(Buffer.from(body, 'base64url').toString()) as [string, string, number];
    return p === purpose && end > Date.now() / 1000 ? data : null;
  } catch { return null; }
}
