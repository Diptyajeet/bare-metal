# Contributing

## Setup

Follow the quick start in the [README](README.md). [ARCHITECTURE.md](docs/ARCHITECTURE.md) explains where things are, and [STUDY_GUIDE.md](docs/STUDY_GUIDE.md) suggests an order for reading the code.

## Before a pull request

```sh
pnpm typecheck
pnpm lint
pnpm content:check
pnpm test
pnpm --filter @bm/web build
pnpm test:e2e
```

The browser tests need Chromium once: `pnpm --filter @bm/web exec playwright install chromium`.

## Rules

- **Facts need a source.** Never write a specification from memory. If a value is not published, leave it out; the site then says so.
- **Models need clear rights.** No models taken from games, and no BMW logos. List every new file in [CREDITS.md](docs/CREDITS.md).
- **Numbers need a script.** Every speed in the README comes from `pnpm bench`.
- **Secrets stay out.** Use `.env.example` for names only.
- Note a larger choice, with its reason, in [DECISIONS.md](docs/DECISIONS.md).
