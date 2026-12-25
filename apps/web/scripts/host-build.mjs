// The build command at the host. Only the public site may change the database; a preview of a branch must not.
import { execSync } from 'node:child_process';

const run = (c) => execSync(c, { stdio: 'inherit' });
if (process.env.VERCEL_ENV === 'production') run('node scripts/migrate.mjs');
run('next build');
