import type { NextConfig } from 'next';

// BM_MODELS=private shows a bought model that was prepared with tools/assets/src/import.mjs. Those files are never in git.
const own = process.env['BM_MODELS'] === 'private';

const config: NextConfig = {
  ...(own && { turbopack: { resolveAlias: { '@bm/content/manifest': '../../models-private/manifest.json' } }, env: { NEXT_PUBLIC_ASSET_BASE: process.env['NEXT_PUBLIC_ASSET_BASE'] || '/packages-private' } }),
  transpilePackages: ['@bm/shared', '@bm/content', '@bm/engine-sim', '@bm/viewer'],
  serverExternalPackages: ['@electric-sql/pglite'],
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  headers: async () => [
    // package files carry a hash of their content in their name, so they never change
    { source: '/:dir(packages|packages-private)/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    { source: '/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' }] },
  ],
  redirects: async () => [{ source: '/', destination: '/m4', permanent: false }],
};
export default config;
