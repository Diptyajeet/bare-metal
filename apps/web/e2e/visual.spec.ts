import { expect, test } from '@playwright/test';
import { open3d, settled, still } from './help';

// Pictures differ a little between graphics cards, so these run on the computer that made them, not on the build server.
test.skip(!!process.env['CI'] || process.platform !== 'win32', 'Reference pictures were made on Windows with a graphics card');
test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); });

for (const [name, url] of [['studio', '/m4?paint=ochre'], ['turbo', '/m4/engine/turbo-front?x=0.7'], ['cut', '/m4/engine?cut=z0'], ['structure', '/m4?look=structure']] as const)
  test(`the ${name} view looks as agreed`, async ({ page }) => {
    await open3d(page, url);
    await settled(page);
    await page.waitForTimeout(600); // the smoothing filter needs a few frames after the last movement
    await expect(page).toHaveScreenshot(`${name}.png`, { maxDiffPixelRatio: 0.02 });
  });
for (const [name, url] of [['about', '/about'], ['sign-in', '/sign-in'], ['search', '/search?q=turbo']] as const)
  test(`the ${name} page looks as agreed`, async ({ page }) => { await still(page); await page.goto(url); await expect(page).toHaveScreenshot(`${name}.png`); });
