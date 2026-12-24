# Benchmarks

Written by `pnpm bench` (tools/bench.mjs). Do not edit by hand.

- Date: 2026-12-24
- Computer: AMD Ryzen 5 7600X 6-Core Processor, 32 GB memory, AMD Radeon RX 9070 XT
- System: Windows_NT 10.0.26200, Node v24.18.0, Chromium 161.0.8219.4 without a window, production build
- Code: d1a2064 plus any uncommitted changes

**This is a fast desktop computer. The numbers do not say how the site runs on a laptop or a phone.** Run the same command there; docs/OWNER_TODO.md has the steps.

## Targets

| What | Target | Result |  |
|---|---|---|---|
| Largest text or picture appears (LCP) | < 2.5 s | 0.25 s, 0.26 s, 0.31 s | met |
| Layout movement (CLS) | < 0.1 | 0.048, 0.013, 0.003 | met |
| Slowest answer to a click | < 200 ms | 344 ms, 80 ms | **missed** |
| 3D files before the first 3D picture | < 6 MB | 1.22 MB, 1.22 MB, 1.22 MB | met |
| Largest system package | < 4 MB | 2.31 MB (engine) | met |
| Draw calls per frame | < 150 | 79 at most | met |
| 3D objects in memory after 48 view changes | no growth | geometries 21 → 21, textures 9 → 9, script memory 17.82 MB → 19.46 MB | met |
| 60 pictures a second on Medium, laptop with Core Ultra 5 125H | ≥ 45 always | not measured: this is another computer. Here the slowest 5% of Medium frames need 5.6 ms | open |

Loading was measured with a limited connection: 10 Mbit/s and 40 ms delay. The three values are the car on a desktop window, the car on a phone-sized window, and a part page. A phone-sized window on this computer is not a phone.

## Time for one frame at 1920 x 1080

Measured from the start of our work to the end of the graphics card's work, for 30 frames. The browser draws one frame per screen refresh, so faster frames do not add pictures. 16.7 ms is 60 pictures a second.

| Quality | View | Middle | Slowest 5% | Draw calls | Triangles, all passes |
|---|---|---|---|---|---|
| medium | Studio | 4.1 ms | 4.7 ms | 32 | 2.35 M |
| medium | Engine apart, turbo chosen | 4.0 ms | 5.6 ms | 15 | 1.11 M |
| medium | Engine running, cut open | 4.5 ms | 5.5 ms | 47 | 3.38 M |
| medium | Whole car in X-ray | 4.0 ms | 5.3 ms | 40 | 3.40 M |
| medium | Whole car apart | 4.0 ms | 5.0 ms | 16 | 1.18 M |
| high | Studio | 5.0 ms | 6.0 ms | 58 | 3.48 M |
| high | Engine apart, turbo chosen | 5.2 ms | 6.6 ms | 41 | 2.19 M |
| high | Engine running, cut open | 5.0 ms | 6.4 ms | 79 | 4.49 M |
| high | Whole car in X-ray | 5.0 ms | 6.5 ms | 67 | 4.53 M |
| high | Whole car apart | 4.8 ms | 6.5 ms | 43 | 2.31 M |
| ultra | Studio | 5.1 ms | 6.6 ms | 58 | 3.48 M |
| ultra | Engine apart, turbo chosen | 4.7 ms | 5.7 ms | 41 | 2.19 M |
| ultra | Engine running, cut open | 5.1 ms | 6.1 ms | 79 | 4.49 M |
| ultra | Whole car in X-ray | 5.0 ms | 6.6 ms | 67 | 4.53 M |
| ultra | Whole car apart | 5.2 ms | 6.3 ms | 43 | 2.31 M |

## Loading

| Page | LCP | First 3D picture | 3D files | Scripts |
|---|---|---|---|---|
| Car, desktop | 0.25 s | 2.74 s | 1.22 MB | 0.76 MB |
| Car, phone size | 0.26 s | 2.69 s | 1.22 MB | 0.76 MB |
| Part page, desktop | 0.31 s | 2.78 s | 1.22 MB | 0.76 MB |

## Server on this computer, with the built-in local database

| Page | Requests | At the same time | Per second | Middle | Slowest 5% | Errors |
|---|---|---|---|---|---|---|
| Part page | 400 | 20 | 137 | 142.1 ms | 190.9 ms | 0 |
| Search page | 300 | 20 | 59 | 340.2 ms | 365.6 ms | 0 |
