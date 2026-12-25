# Progress

For whoever continues. Read this first, then DECISIONS.md.

## State

Milestones 1 to 4 of the brief are built: engine, all ten systems with every view mode, accounts with the garage, and the content studio. Milestones 5 to 8 have not been started: second car, quizzes, shared tours, timeline, assistant.

The site is online at https://bare-metal-ten.vercel.app (Vercel, with a Neon Postgres database, both in Singapore). Every push to `main` puts a new version online. Accounts are closed there until a mail service is set.

## Checks

| Check | Last result |
|---|---|
| `pnpm test` | 48 passed |
| `pnpm test:e2e` | 45 passed, Chromium without a window |
| The same journey, accessibility and picture tests against the live site, 2026-12-25 | 35 of 36 passed. The sign-in picture differs on purpose: accounts are closed there |
| `pnpm typecheck`, `pnpm lint`, `pnpm content:check` | clean |
| `pnpm bench` | all targets met here; the laptop target is open |
| `pnpm audit --prod` | no known problems |
| GitHub Actions | passing: code, database tests on a real Postgres server, and browser tests on three machines |

## Next, in order

1. Run `pnpm bench` on the laptop (OWNER_TODO.md, 2) and adjust `TIERS` if needed.
2. Find more sources, and confirm more materials.
3. Milestone 5: turn the fixed name `m4` into a parameter (ARCHITECTURE.md, "Adding a car").

## Good to know

- Pictures of all main views, round by round: `docs/visual-log`. Make new ones with `pnpm shots <folder> name=/m4/engine@1440x900`.
- After changing models or lighting: `pnpm stills`, then check `apps/web/e2e/visual.spec.ts-snapshots`.
- After changing models: `pnpm assets` needs Blender 5.2, found through `BLENDER` or the folder `../bare-metal-tools`.
- In Git Bash, set `MSYS_NO_PATHCONV=1` before passing paths that start with `/`.
- Test data lives in `apps/web/.data`. Deleting the folder resets the local site.
