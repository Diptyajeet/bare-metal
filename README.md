# Bare Metal

Open a performance car in the browser, take it apart, and see how each piece works.

![Opening the bonnet, taking the engine apart, putting it back and running it cut open](docs/journey.gif)

There is no live link yet. Putting it online needs accounts that belong to the owner: see [OWNER_TODO.md](docs/OWNER_TODO.md).

> Independent educational project. Not affiliated with, sponsored by or approved by BMW AG. BMW and M model names are trademarks of BMW AG.

## What you can do

- Look into 125 parts in 10 systems of an M4 Competition Coupé, each with its own page and link
- See through the car, see its structure, take it apart with a slider, or cut it open anywhere
- Run the engine 60 times slower and follow air, fuel, exhaust, oil and coolant
- Read every explanation in a simple and an engineer version
- Check 100 facts, each with its source and the date it was checked. Unknown values say "Not published"
- Follow four guided tours, or search by other names ("forced induction") and with typing mistakes
- With an account: save cars and parts, keep private notes, suggest corrections
- For editors: change texts and 3D links, preview, approve, publish, and go back with one click

Everything also works with a keyboard, without motion, and without 3D.

## Start it

You need [Node.js](https://nodejs.org) 22 or newer. No accounts, no Docker. Internet is only needed for the installation.

```powershell
corepack enable pnpm
```
```powershell
pnpm install
```
```powershell
pnpm dev
```

Open <http://localhost:3210>. Mail, such as the link that confirms an account, is printed in the same window.

To open the content studio, start with your own address as the owner, sign up with it, and switch on two-step sign-in:

```powershell
$env:OWNER_EMAIL = "you@example.com"; pnpm dev
```

## How it is built

```mermaid
flowchart LR
  B[Blender scripts] --> G[Compressed 3D files] --> V[3D view<br/>three.js, WebGPU]
  C[Parts, facts, sources] --> D[(Postgres)] --> R[Frozen release] --> N[Next.js pages] --> V
  S[Content studio] --> D
```

[Architecture](docs/ARCHITECTURE.md), [graphics](docs/GRAPHICS.md), [security](docs/SECURITY.md), [decisions](docs/DECISIONS.md), [study guide](docs/STUDY_GUIDE.md), [progress](docs/PROGRESS.md), [credits](docs/CREDITS.md)

## Measured

On a desktop with a Ryzen 5 7600X and a Radeon RX 9070 XT, 2026-12-24, by `pnpm bench`. All values and conditions: [BENCHMARKS.md](docs/BENCHMARKS.md).

| | Target | Result |
|---|---|---|
| First text or picture | under 2.5 s | 0.28 to 0.30 s |
| The 3D picture replaces the still one, at 10 Mbit/s | none set | 3.8 to 4.0 s |
| Slowest answer to a click | under 200 ms | 56 ms |
| 3D files before the first 3D picture | under 6 MB | 1.5 to 2.5 MB |
| Draw calls in one frame | under 150 | 79 at most |
| Memory after 48 view changes | no growth in 3D objects | none |
| 60 pictures a second on an ordinary laptop | at least 45 | **not measured yet** |

## Tests

| Command | What it checks |
|---|---|
| `pnpm test` | Engine movement, view links, content rules, database, uploads, edge Worker |
| `pnpm --filter @bm/web build`, then `pnpm test:e2e` | The journey, accounts, studio, accessibility and pictures in a real browser. Once before: `pnpm --filter @bm/web exec playwright install chromium` |
| `pnpm typecheck`, `pnpm lint`, `pnpm content:check` | Types, style, and that every published part is complete |

## Limitations

- **The shapes are illustrative.** The body is an original design, and inner parts are simplified. Do not use them for repairs or measurements.
- **Speed on laptops and phones is unknown.** Only the desktop above was available.
- **Only Chromium was tested**, without a window. Safari, Firefox, real phones and screen readers were not.
- **The still picture stays for a moment before the 3D one appears**, because all shaders are built first. Clicks during that moment were not measured.
- **The checks on GitHub have never run**, and so the tests against a real Postgres server have not either. The local database handles one connection at a time.
- Connecting rod length, valve timing and valve lift are not published. The engine uses stand-ins.
- All facts come from three publications by BMW. Independent sources are missing.
- Only this one car exists. Quizzes, comparing cars, shared tours and an assistant are not built.
- The site is in English only.
