import { expect, type Page } from '@playwright/test';
import { createHmac, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

type Read = { loaded: string[]; settled: boolean; opening: boolean; deg: number; geometries: number; textures: number; calls: number; cam: unknown };
type W = Window & { stage: { read(): Read; offsets(): number } };
export const SITE = process.env['LIVE_URL'] ?? 'http://localhost';
export const PASSWORD = 'quiet river seven lamps';

/** 3D without the opening film. */
export async function open3d(page: Page, url: string, quality = process.env['CI'] ? 'low' : 'medium') {
  await page.context().addCookies([{ name: 'quality', value: quality, url: SITE }]);
  await page.addInitScript(() => sessionStorage.setItem('opened', '1'));
  await page.goto(url);
}
export const settled = (page: Page) => page.waitForFunction(() => { const s = (window as unknown as W).stage?.read(); return s && s.loaded.length > 0 && s.settled; });
export const read = (page: Page) => page.evaluate(() => (window as unknown as W).stage.read());
export const offsets = (page: Page) => page.evaluate(() => (window as unknown as W).stage?.offsets() ?? -1);
export const still = (page: Page) => page.context().addCookies([{ name: 'quality', value: 'still', url: SITE }]);

const box = path.join(import.meta.dirname, '../.data/test/mail');
export async function mailTo(address: string, subject: RegExp) {
  let link = '';
  await expect.poll(() => {
    const f = fs.existsSync(box) ? fs.readdirSync(box).filter((x) => x.includes(address)).sort().map((x) => fs.readFileSync(path.join(box, x), 'utf8')).filter((x) => subject.test(x)).pop() : undefined;
    return (link = f?.match(/https?:\S+/)?.[0] ?? '');
  }).not.toBe('');
  return link;
}
export async function signUp(page: Page, email = `${randomUUID().slice(0, 8)}@example.com`, name = 'Test Person') {
  await still(page);
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Almost done')).toBeVisible();
  await page.goto(await mailTo(email, /Confirm/));
  await expect(page.getByRole('heading', { name: 'Your garage' })).toBeVisible();
  return email;
}
/** The six digits an authenticator app would show. */
export function totp(secret: string, now = Date.now()) {
  const bits = [...secret.replace(/=+$/, '').toUpperCase()].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const t = Buffer.alloc(8);
  t.writeBigUInt64BE(BigInt(Math.floor(now / 30000)));
  const h = createHmac('sha1', key).update(t).digest();
  const o = h[19]! & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
export async function twoStep(page: Page) {
  await page.goto('/account');
  const part = page.getByRole('heading', { name: 'Two-step sign-in' });
  await expect(part).toBeVisible();
  await page.getByLabel('Your password').first().fill(PASSWORD);
  await page.getByRole('button', { name: 'Set it up' }).click();
  const secret = (await page.getByTestId('totp-key').textContent())!;
  const backup = await page.locator('ul.font-mono li').first().textContent();
  await page.getByLabel(/six digits/).fill(totp(secret));
  await page.getByRole('button', { name: 'Switch it on' }).click();
  await expect(page.getByText('On. You are asked for a code')).toBeVisible();
  return { secret, backup: backup! };
}
