import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { open3d, settled, signUp, still } from './help';

const axe = async (page: import('@playwright/test').Page) => {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`);
};
for (const url of ['/m4', '/m4/engine', '/m4/brakes', '/m4/engine/turbo-front', '/m4/parts', '/m4/tours', '/m4/tours/follow-the-air', '/about', '/sources', '/privacy', '/search?q=turbo', '/sign-in', '/sign-up', '/reset', '/nothing-here'])
  test(`accessibility rules hold on ${url}`, async ({ page }) => { await still(page); await page.goto(url); expect(await axe(page)).toEqual([]); });

test('accessibility rules hold in 3D, with settings open and the engine running', async ({ page }) => {
  await open3d(page, '/m4/engine?run=1&flow=1&cut=z0', 'low');
  await page.waitForFunction(() => (window as unknown as { stage?: { read(): { loaded: string[] } } }).stage?.read().loaded.includes('engine'));
  await page.getByRole('button', { name: 'Settings' }).click();
  expect(await axe(page)).toEqual([]);
});
test('accessibility rules hold for a signed-in visitor', async ({ page }) => {
  await signUp(page);
  for (const u of ['/garage', '/account', '/m4/engine/pistons', '/studio']) { await page.goto(u); expect(await axe(page), u).toEqual([]); }
});
test('the whole journey works with the keyboard', async ({ page }) => {
  await open3d(page, '/m4', 'low');
  await settled(page);
  const press = async (name: string | RegExp, role: 'link' | 'button') => {
    const t = page.getByRole(role, { name, exact: typeof name === 'string' }).first();
    for (let i = 0; i < 60; i++) { if (await t.evaluate((e) => e === document.activeElement)) break; await page.keyboard.press('Tab'); }
    await expect(t).toBeFocused();
    await page.keyboard.press('Enter');
  };
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the text' })).toBeFocused();
  await press('Open the bonnet', 'link');
  await expect(page.getByRole('heading', { name: 'Engine', exact: true })).toBeVisible();
  await press('Take it apart', 'button');
  await expect(page).toHaveURL(/x=1/);
  await press('Put it back together', 'link');
  await expect(page).toHaveURL(/\/m4$/);
});
