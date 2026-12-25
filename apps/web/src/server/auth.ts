import 'server-only';
import { passkey } from '@better-auth/passkey';
import { BRAND } from '@bm/shared';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { twoFactor } from 'better-auth/plugins';
import { and, eq } from 'drizzle-orm';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { getDb, type Db } from './db';
import * as t from './db/schema';
import { accountsOpen, mailer } from './mail';
import { secret } from './tokens';

export const ORIGIN = process.env['BETTER_AUTH_URL'] ?? `http://localhost:${process.env['PORT'] ?? 3210}`;

const build = (db: Db) => betterAuth({
  appName: BRAND, baseURL: ORIGIN, secret: secret(), telemetry: { enabled: false },
  database: drizzleAdapter(db, { provider: 'pg', schema: t }),
  user: { additionalFields: { role: { type: 'string', input: false, required: false, defaultValue: 'member' } }, deleteUser: { enabled: true } },
  emailAndPassword: {
    enabled: true, minPasswordLength: 10, maxPasswordLength: 128, requireEmailVerification: true, revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => { void mailer().send({ to: user.email, subject: `Choose a new password for ${BRAND}`, text: `Open this link to choose a new password. It works for one hour.\n\n${url}\n\nIf you did not ask for this, you can ignore this message.` }); },
  },
  emailVerification: {
    sendOnSignUp: true, sendOnSignIn: true, autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => { void mailer().send({ to: user.email, subject: `Confirm your address for ${BRAND}`, text: `Open this link to finish making your account:\n\n${url}` }); },
  },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24, freshAge: 60 * 60 * 24 },
  advanced: { cookiePrefix: 'bm', defaultCookieAttributes: { sameSite: 'lax', httpOnly: true }, ipAddress: { ipAddressHeaders: ['x-forwarded-for'] } },
  rateLimit: { enabled: process.env['BM_TEST'] !== '1', storage: 'database', window: 60, max: 100, customRules: { '/sign-in/email': { window: 60, max: 8 }, '/sign-up/email': { window: 3600, max: 10 }, '/two-factor/*': { window: 60, max: 6 }, '/request-password-reset': { window: 3600, max: 5 }, '/get-session': false } },
  databaseHooks: {
    session: { create: { after: async (s) => {
      // the address in OWNER_EMAIL becomes the owner once it has been confirmed
      const owner = process.env['OWNER_EMAIL']?.toLowerCase();
      if (owner) await db.update(t.user).set({ role: 'owner' }).where(and(eq(t.user.id, s.userId), eq(t.user.email, owner), eq(t.user.emailVerified, true)));
    } } },
  },
  plugins: [twoFactor({ issuer: BRAND }), passkey({ rpName: BRAND, rpID: new URL(ORIGIN).hostname, origin: ORIGIN }), nextCookies()],
});
const keep = globalThis as unknown as { bmAuth?: Promise<ReturnType<typeof build>> };
export const getAuth = () => (keep.bmAuth ??= getDb().then(build));

export type Me = { id: string; name: string; email: string; role: t.Role; twoFactor: boolean };
export const currentUser = cache(async (): Promise<Me | null> => {
  if (!accountsOpen()) return null;
  const s = await (await getAuth()).api.getSession({ headers: await headers() });
  if (!s) return null;
  // the role is read fresh, so taking a role away works at once
  const [u] = await (await getDb()).select().from(t.user).where(eq(t.user.id, s.user.id));
  return u ? { id: u.id, name: u.name, email: u.email, role: u.role, twoFactor: u.twoFactorEnabled } : null;
});
export async function requireUser(): Promise<Me> {
  return (await currentUser()) ?? redirect('/sign-in');
}
export const atLeast = (role: t.Role, min: t.Role) => t.ROLES.indexOf(role) >= t.ROLES.indexOf(min);
export type Access = { ok: true; me: Me } | { ok: false; reason: 'anonymous' | 'role' | 'two-step' };
/** Staff need the right role and two-step sign-in. */
export async function staffAccess(min: t.Role): Promise<Access> {
  const me = await currentUser();
  if (!me) return { ok: false, reason: 'anonymous' };
  if (!atLeast(me.role, min)) return { ok: false, reason: 'role' };
  if (!me.twoFactor) return { ok: false, reason: 'two-step' };
  return { ok: true, me };
}
