# Architecture

```mermaid
flowchart LR
  V[Visitor's browser<br/>React + three.js] -->|pages, actions| W[apps/web<br/>Next.js]
  V -->|3D packages| P[(public/packages<br/>or apps/edge)]
  W --> D[(Postgres<br/>local: PGlite)]
  D -->|outbox| W
  W -->|events, signed| E[apps/edge<br/>Cloudflare Worker]
  E --> R[(R2 storage)]
  E --> Q[[Queue]] --> E
  B[Blender scripts] --> A[tools/assets] --> P
  A --> M[manifest.json] --> W
```

| Folder | Job |
|---|---|
| `apps/web` | Pages, accounts, garage, content studio, database |
| `apps/edge` | 3D files, uploads and release copies at the network edge. Optional |
| `packages/viewer` | The whole 3D view. Knows nothing about Next.js |
| `packages/engine-sim` | The movement of a six-cylinder engine as pure functions of the crank angle |
| `packages/content` | The parts, facts, sources and tours that ship with the repository, and the rules a release must pass |
| `packages/shared` | Data shapes (Zod), units, the name of the site |
| `tools` | Models, stills, screenshots, benchmark, local start |

## One view, one address

Everything on the screen is described by one plain object, `View` (`packages/viewer/src/state.ts`). A pure function `reduce` turns a view and an event into the next view. `toQuery` and `fromQuery` write it into the address and read it back. A shared link, the back button, a tour step, a saved garage car and the still tests all use the same two functions.

React sets the target. `Stage` (`packages/viewer/src/stage.ts`) moves towards it every frame from wherever things are now. That is why every movement can be interrupted, and why React does not render during movement.

## Content and releases

Editors change rows in the working tables. Each change goes back to `draft`. `publish` (`apps/web/src/server/content.ts`) does this in one transaction:

1. Take the working copy. Replace everything that is not approved by its last published version.
2. Check it with `validateRelease`: 3D objects, sources, links. Any problem stops it.
3. Store the result as one frozen snapshot and make it the active one. A unique index allows only one active release.
4. Write an event to the outbox and an entry to the log.

A page reads one snapshot, so a visitor never sees a mixture. Going back means marking an older snapshot as active.

## Outbox

An event is saved in the same transaction as the change it belongs to, so neither can exist without the other. `drain` sends it afterwards. A worker locks a row with `for update skip locked`, so two workers never hold the same event. If sending fails, the row stays. An event can therefore arrive twice, and the receiver must accept that. The Worker writes the same file again, which changes nothing.

## Local versions of cloud services

| Service | On your computer | Chosen in |
|---|---|---|
| Postgres | PGlite, the same database compiled to WebAssembly, one connection | `server/db/index.ts` |
| File storage | A folder in `.data` | `server/storage.ts` |
| Worker, R2, Queue | Wrangler's simulation, with `pnpm dev --edge` | `apps/edge` |
| Mail | Printed, and saved in `.data/mail` | `server/mail.ts` |
| Error reports | Console | `server/log.ts` |

## Adding a car

A car is content and files. Engines and cars have separate tables, so two cars can share an engine. New parts need entries in the content and objects in the model with the same names. The tables and the viewer do not need new code for this, but two places still name the M4 today: the `/m4` address folder and the constant `CAR` in `server/content.ts`. Turn both into a parameter when the second car arrives.
