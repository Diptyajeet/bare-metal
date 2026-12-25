<h1 align="center">Bare Metal</h1>

<p align="center">Open a performance car in the browser, take it apart, and see how each piece works.</p>

<p align="center"><a href="https://bare-metal-ten.vercel.app"><strong>Open the live site</strong></a></p>

<p align="center">
  <a href="https://github.com/Diptyajeet/bare-metal/actions/workflows/ci.yml"><img alt="Checks" src="https://github.com/Diptyajeet/bare-metal/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-black">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca">
  <img alt="three.js WebGPU" src="https://img.shields.io/badge/three.js-WebGPU-black">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178c6">
  <img alt="Postgres" src="https://img.shields.io/badge/Postgres-4169e1">
</p>

![Opening the bonnet, taking the engine apart, putting it back and running it cut open](docs/images/journey.gif)

Bare Metal is an interactive 3D guide to the BMW M4 Competition Coupé. It covers 125 parts in 10 systems, each with its own page, and 100 facts that name their source. Try it at **[bare-metal-ten.vercel.app](https://bare-metal-ten.vercel.app)**, or run it on your own computer.

> Independent educational project. Not affiliated with, sponsored by or approved by BMW AG. BMW and M model names are trademarks of BMW AG. The car shown is an original, simplified design.

**Contents:** [Features](#features) · [Quick start](#quick-start) · [Architecture](#architecture) · [Performance](#performance) · [Tests](#tests) · [Documentation](#documentation) · [Limitations](#limitations)

## Features

| | |
|---|---|
| ![The whole car](docs/images/home.jpg) | ![The front turbocharger with its connected parts](docs/images/part.jpg) |
| **Explore.** Turn the car, open it, see through it, or take it apart with a slider. | **Understand.** Every part has a simple and an engineer explanation, with sourced facts. |
| ![The engine running, cut open](docs/images/running.jpg) | ![The structure of the car](docs/images/structure.jpg) |
| **Run it.** Watch the engine 60 times slower and follow air, fuel, exhaust, oil and coolant. | **Look inside.** Cut the car open anywhere, or show its structure and materials. |

- **Guided tours and search.** Four tours. Search understands other names ("forced induction") and typing mistakes.
- **Garage.** With an account, visitors save cars and parts, keep private notes and suggest corrections.
- **Content studio.** Editors change, preview, approve and publish content, and can go back to an earlier release.
- **Accessible.** Works with a keyboard, with reduced motion, and without 3D.

## Quick start

You need [Node.js](https://nodejs.org) 22 or newer. Docker and accounts are not needed.

```sh
git clone https://github.com/Diptyajeet/bare-metal.git
cd bare-metal
corepack enable pnpm
pnpm install
pnpm dev
```

Open <http://localhost:3210>. Emails, such as the one that confirms an account, are printed in the terminal.

<details>
<summary><b>Open the content studio</b></summary>

Start with your own address as the owner:

```powershell
# Windows PowerShell
$env:OWNER_EMAIL = "you@example.com"; pnpm dev
```

```sh
# macOS and Linux
OWNER_EMAIL=you@example.com pnpm dev
```

Sign up with that address, open the link from the terminal, switch on two-step sign-in, and go to `/studio`.

</details>

All settings are explained in [`.env.example`](.env.example). For local work, none is required.

## Architecture

```mermaid
flowchart LR
  B[Blender scripts] --> G[Compressed 3D files] --> V[3D view<br/>three.js, WebGPU]
  C[Parts, facts, sources] --> D[(Postgres)] --> R[Frozen release] --> N[Next.js pages] --> V
  S[Content studio] --> D
```

```text
apps/
  web/          Next.js site: pages, accounts, garage, studio, database
  edge/         Cloudflare Worker for 3D files and uploads (optional)
packages/
  viewer/       The 3D view, independent of Next.js
  engine-sim/   Movement of a six-cylinder engine as pure functions
  content/      Parts, facts, sources, tours, and the rules for a release
  shared/       Data shapes and units
tools/          Blender models, asset pipeline, benchmark, screenshots
docs/           Documentation
```

Some parts worth a look:

- **Few draw calls.** All objects of a system are merged; a small texture holds the position and look of each one. A frame needs 79 draw calls at most. [GRAPHICS.md](docs/GRAPHICS.md)
- **Every view is a link.** One plain object describes the screen, so links, the back button, tours and tests share the same code. [`state.ts`](packages/viewer/src/state.ts)
- **Releases are frozen copies.** Visitors never see half-finished edits, and going back is one step. [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **Local versions of cloud services.** Database, mail and storage all run on your computer. [SECURITY.md](docs/SECURITY.md) covers how accounts and uploads are protected.

## Performance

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
| `pnpm test:e2e` | The full journey, accounts, studio, accessibility and pictures, in a real browser |
| `pnpm typecheck` · `pnpm lint` | Types and code style |
| `pnpm content:check` | Every published part is complete and has valid sources |

The browser tests need a build and Chromium first; [CONTRIBUTING.md](CONTRIBUTING.md) has the steps.

## Documentation

| | |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | How the pieces fit together |
| [Graphics](docs/GRAPHICS.md) | From Blender to the screen |
| [Security](docs/SECURITY.md) | Risks, protections and known limits |
| [Decisions](docs/DECISIONS.md) | What was chosen, and why |
| [Benchmarks](docs/BENCHMARKS.md) | All measurements and their conditions |
| [Study guide](docs/STUDY_GUIDE.md) | Reading order and 25 questions about the code |
| [Visual log](docs/visual-log/README.md) | How the main views improved |
| [Progress](docs/PROGRESS.md) · [Owner's to-do list](docs/OWNER_TODO.md) | Current state, and the steps for going online |
| [Credits](docs/CREDITS.md) | Sources and licences of all assets |

## Limitations

- **The shapes are illustrative.** The body is an original design, and inner parts are simplified. Do not use them for repairs or measurements.
- **Speed on laptops and phones is unknown.** Only the desktop above was available.
- **Only Chromium was tested**, without a window. Safari, Firefox, real phones and screen readers were not.
- **The still picture stays for a moment before the 3D one appears**, because all shaders are built first. Clicks during that moment were not measured.
- **Picture comparisons run on Windows only.** The checks on GitHub have no graphics card, so they draw slowly and skip these 7 tests.
- Connecting rod length, valve timing and valve lift are not published. The engine uses stand-ins.
- All facts come from three publications by BMW. Independent sources are missing.
- Only this one car exists. Quizzes, comparing cars, shared tours and an assistant are not built.
- Accounts are closed on the live site, because it has no mail service yet. The garage and the content studio work when you run it yourself.
- The site is in English only.

## Licence

[MIT](LICENSE). You may use, change and share the code, 3D models and pictures if you keep the copyright notice. The Archivo typeface has its own licence; see [CREDITS.md](docs/CREDITS.md). The licence gives no rights to BMW trademarks.
