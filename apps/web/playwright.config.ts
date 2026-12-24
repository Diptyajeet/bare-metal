import { defineConfig } from '@playwright/test';

const PORT = 3211;
const ci = !!process.env['CI'];
// Real graphics card on a normal computer; software drawing on a build server.
const gpu = ci ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // without a graphics card two tests at once slow each other down to a crawl; GitHub uses several machines instead
  workers: ci ? 1 : 5,
  retries: ci ? 1 : 0,
  timeout: ci ? 240_000 : 40_000,
  expect: { timeout: ci ? 60_000 : 10_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
  reporter: ci ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: { baseURL: `http://localhost:${PORT}`, viewport: { width: 1440, height: 900 }, launchOptions: { args: gpu }, trace: 'retain-on-failure' },
  webServer: {
    command: `node e2e/server.mjs ${PORT}`,
    url: `http://localhost:${PORT}/api/health`, timeout: 60_000, reuseExistingServer: false, stdout: 'ignore',
  },
});
