import next from 'eslint-config-next/core-web-vitals';
import ts from 'eslint-config-next/typescript';

const config = [
  { ignores: ['**/.next/**', '**/node_modules/**', '**/.data/**', '**/.wrangler/**', '**/test-results/**', '**/playwright-report/**', '**/next-env.d.ts', 'packages/content/src/generated/**', 'models-private/**'] },
  ...next, ...ts,
  { settings: { next: { rootDir: 'apps/web' }, react: { version: '19' } }, rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }], '@next/next/no-html-link-for-pages': 'off' } },
];
export default config;
