import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@bm/shared', '@bm/content', '@bm/engine-sim', '@bm/viewer'],
  serverExternalPackages: ['@electric-sql/pglite'],
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  headers: async () => [
    // package files carry a hash of their content in their name, so they never change
    { source: '/packages/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    { source: '/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' }] },
  ],
  redirects: async () => [{ source: '/', destination: '/m4', permanent: false }],
};
export default config;
