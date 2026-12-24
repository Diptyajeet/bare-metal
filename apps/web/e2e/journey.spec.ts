import { devices, expect, test } from '@playwright/test';
import { offsets, open3d, read, settled, still } from './help';

test('the opening can be skipped, and the car opens step by step and closes again', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.context().addCookies([{ name: 'quality', value: 'low', url: 'http://localhost' }]);
  await page.goto('/m4');
  await expect(page.getByRole('heading', { name: 'M4 Competition Coupé' })).toBeVisible();
  await page.getByRole('button', { name: 'Skip opening' }).click();
  await expect(page.getByRole('button', { name: 'Skip opening' })).toBeHidden();
  await page.getByRole('link', { name: 'Open the bonnet' }).click();
  await expect(page).toHaveURL(/\/m4\/engine/);
  await expect(page.getByRole('heading', { name: 'Engine', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Take it apart' }).click();
  await expect.poll(() => offsets(page)).toBeGreaterThan(0.5);
  // interrupt: open a part while everything is still moving
  await page.goto('/m4/engine/turbo-front?x=0.6');
  await expect(page.getByRole('heading', { name: 'Front turbocharger' })).toBeVisible();
  await page.getByRole('link', { name: 'Engine', exact: true }).first().click();
  await page.getByRole('button', { name: 'Start the engine' }).click();
  await page.waitForFunction(() => ((window as unknown as { stage?: { read(): { crankSpeed: number } } }).stage?.read().crankSpeed ?? 0) > 0);
  await page.getByRole('link', { name: 'Put it back together' }).click();
  await expect(page).toHaveURL(/\/m4$/);
  await expect.poll(() => offsets(page), { timeout: process.env['CI'] ? 90000 : 20000 }).toBe(0);
  expect(errors).toEqual([]);
});
test('a shared link shows the same view again', async ({ page, context }) => {
  await open3d(page, '/m4/engine?look=xray&x=0.4&cut=-z0.1');
  await settled(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Closer' }).click();
  await expect(page).toHaveURL(/cam=/);
  await settled(page);
  const [url, a] = [page.url(), await read(page)];
  const other = await context.newPage();
  await open3d(other, url);
  await settled(other);
  const b = await read(other);
  const near = (x: unknown) => JSON.parse(JSON.stringify(x), (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)) as unknown;
  expect(near(b.cam)).toEqual(near(a.cam));
  expect(other.url()).toBe(url);
});
test('the back button returns to the earlier view', async ({ page }) => {
  await open3d(page, '/m4/brakes');
  await page.getByRole('navigation', { name: 'Systems' }).getByRole('link', { name: 'Cooling' }).click();
  await expect(page.getByRole('heading', { name: 'Cooling' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Brakes', exact: true })).toBeVisible();
});
test('search finds a part by another name, with the keyboard only', async ({ page }) => {
  await still(page);
  await page.goto('/m4');
  await expect(async () => { await page.keyboard.press('/'); await expect(page.getByRole('combobox')).toBeFocused({ timeout: 500 }); }).toPass();
  await page.keyboard.type('forced induction');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/turbo/);
  await page.goto('/search?q=cranckshaft');
  await expect(page.getByRole('link', { name: 'Crankshaft', exact: true })).toBeVisible();
});
test('old links to renamed parts keep working, unknown ones say so', async ({ page }) => {
  await still(page);
  await page.goto('/m4/engine/turbocharger-front');
  await expect(page).toHaveURL(/\/m4\/engine\/turbo-front$/);
  await page.goto('/m4/engine/flux-capacitor');
  await expect(page.getByRole('heading', { name: 'This part is not here' })).toBeVisible();
});
test('still pictures give the whole story without 3D', async ({ page }) => {
  await still(page);
  await page.goto('/m4/brakes/front-discs');
  await expect(page.getByRole('heading', { name: 'What it does' })).toBeVisible();
  await expect(page.locator('img.poster')).toHaveJSProperty('complete', true);
  expect(await page.locator('img.poster').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(800);
  await expect(page.locator('canvas')).toHaveCount(0);
});
test('reduced motion jumps instead of flying', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.context().addCookies([{ name: 'quality', value: 'low', url: 'http://localhost' }]);
  await page.goto('/m4/engine');
  await settled(page);
  await expect(page.getByRole('button', { name: 'Skip opening' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Take it apart' }).click();
  await expect.poll(() => offsets(page), { timeout: process.env['CI'] ? 15000 : 1500 }).toBeGreaterThan(1);
});
test('it also runs without WebGPU', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open3d(page, '/m4/engine?webgl', 'low');
  await settled(page);
  expect((await read(page)).calls).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});
test('a missing model file is explained and can be tried again', async ({ page }) => {
  await page.route('**/packages/brakes*', (r) => r.abort());
  await open3d(page, '/m4/engine', 'low');
  await expect(page.getByText('A model file did not load.')).toBeVisible();
  await page.unroute('**/packages/brakes*');
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.waitForFunction(() => (window as unknown as { stage: { read(): { loaded: string[] } } }).stage.read().loaded.includes('brakes'));
  await expect(page.getByText('A model file did not load.')).toBeHidden();
});
test('units and reading level are remembered', async ({ page }) => {
  await still(page);
  await page.goto('/m4/engine/pistons');
  await page.getByRole('tab', { name: 'Engineer' }).click();
  await page.goto('/m4/engine/crankshaft');
  await expect(page.getByRole('tab', { name: 'Engineer' })).toHaveAttribute('aria-selected', 'true');
});
test('no button is covered or cut off in laptop windows', async ({ page }) => {
  // with 3D, because the still pictures have no tools
  for (const url of ['/m4', '/m4/engine', '/m4/engine?run=1&cut=z0']) {
    await open3d(page, url, 'low');
    await expect(page.getByRole('button', { name: 'X-ray' })).toBeVisible();
    for (const [width, height] of [[1536, 730], [1366, 768], [1366, 640], [1280, 720], [1280, 600], [1024, 768]] as const) {
      await page.setViewportSize({ width, height });
      const bad = () => page.evaluate(() => {
        const panel = document.querySelector('.panel-body')?.getBoundingClientRect().left ?? innerWidth;
        return [...document.querySelectorAll('a, button, input, select')].filter((e) => {
          const r = e.getBoundingClientRect();
          if (!r.width || e.closest('.panel-body, .labels') || (e as HTMLElement).innerText === 'Skip to the text') return false;
          if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || (e.closest('.tools') && r.right > panel)) return true;
          return [0.1, 0.5, 0.9].some((x) => { const top = document.elementFromPoint(r.x + r.width * x, r.y + r.height / 2); return !top || !(e.contains(top) || top.contains(e)); });
        }).map((e) => e.textContent || e.getAttribute('aria-label') || e.id);
      });
      const overlap = () => page.evaluate(() => document.querySelector('.notice')!.getBoundingClientRect().top - Math.max(...[...document.querySelectorAll('.tools .rail')].map((e) => e.getBoundingClientRect().bottom)));
      await expect.poll(overlap, { message: `notice at ${width} x ${height}`, timeout: process.env['CI'] ? 30000 : 4000 }).toBeGreaterThanOrEqual(0);
      await expect.poll(bad, { message: `${url} at ${width} x ${height}`, timeout: process.env['CI'] ? 30000 : 4000 }).toEqual([]);
    }
  }
});
test.describe('on a phone', () => {
  const { defaultBrowserType: _, ...pixel } = devices['Pixel 7'];
  test.use(pixel);
  test('the sheet opens fully and the page never scrolls sideways', async ({ page }) => {
    await still(page);
    await page.goto('/m4/engine/turbo-front');
    const handle = page.getByRole('button', { name: 'Resize the text panel' });
    await expect(async () => { await handle.click(); await expect(handle).toHaveAttribute('aria-expanded', 'true', { timeout: 800 }); }).toPass();
    for (const url of ['/m4', '/m4/engine', '/about', '/search?q=brake', '/sign-in']) {
      await page.goto(url);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), url).toBeLessThanOrEqual(0);
    }
  });
});
