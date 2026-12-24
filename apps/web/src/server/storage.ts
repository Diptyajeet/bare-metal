import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA } from './db';
import { ORIGIN_FOR_UPLOADS } from './urls';
import { makeToken, secret } from './tokens';

export const MAX_UPLOAD = 40 * 1024 * 1024;
/** Private files. Nothing stored here is served to visitors. */
export interface Storage {
  /** A short-lived address that accepts exactly one file of at most this size. */
  signUpload(key: string, maxBytes: number): string;
  read(key: string): Promise<Uint8Array | null>;
  remove(key: string): Promise<void>;
}
const dir = path.join(DATA, 'uploads');
export const KEY = /^[a-f0-9-]{36}$/;
const file = (key: string) => { if (!KEY.test(key)) throw new Error('Bad key'); return path.join(dir, key); };
export const localStorage: Storage & { write(key: string, data: Uint8Array): Promise<void> } = {
  signUpload: (key, max) => `/api/uploads/${key}?token=${makeToken('upload', `${key}:${max}`, 600)}`,
  read: (key) => fs.readFile(file(key)).then((b) => new Uint8Array(b), () => null),
  remove: (key) => fs.rm(file(key), { force: true }),
  write: async (key, data) => { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(file(key), data, { flag: 'wx' }); },
};
/** Cloudflare R2 behind our own Worker in apps/edge, which checks the same signature. */
const edge = (base: string, key: string): Storage => {
  const auth = () => ({ authorization: `Bearer ${makeToken('service', 'web', 60, key)}` });
  return {
    signUpload: (k, max) => `${base}/upload/${k}?token=${makeToken('upload', `${k}:${max}`, 600, key)}`,
    read: async (k) => { const r = await fetch(`${base}/private/${k}`, { headers: auth() }); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; },
    remove: async (k) => { await fetch(`${base}/private/${k}`, { method: 'DELETE', headers: auth() }); },
  };
};
export const storage = (): Storage => (ORIGIN_FOR_UPLOADS ? edge(ORIGIN_FOR_UPLOADS, process.env['EDGE_SECRET'] ?? secret()) : localStorage);
