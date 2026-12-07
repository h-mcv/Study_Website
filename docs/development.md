# Development

Start at the [roadmap checkpoint](roadmap/progress.md). The current application is built with Node 24, as used in CI. The legacy build has no npm dependencies.

```sh
node --version
npm test
SITE_VARIANT=lc npm run build
SITE_VARIANT=jc npm run build
SITE_VARIANT=hub npm run build
```

Each build replaces `dist/`. Run them sequentially in a checkout, or run independent builds in separate temporary fixtures. Use a static HTTP server for generated documents, and a Vercel-compatible preview to verify redirects and SPA rewrites. A plain static server cannot establish rewrite behaviour. Use separate disposable browser profiles or origins for brand and PWA checks, with synthetic fixtures and mocked account requests.

See [architecture](architecture.md), [testing](testing.md), [deployment](deployment.md) and the [data model notes](data-models.md).

## Isolated React preview

The legacy build above stays available as the parity reference. Use the same Node 24 installation for the npm-locked preview toolchain.

```sh
npm ci
SITE_VARIANT=lc npm run dev
npm run typecheck
npm run lint
SITE_VARIANT=lc npm run build:preview
SITE_VARIANT=lc npm run preview
```

The Vite commands bind to loopback by default. Replace `lc` with `jc` or `hub` to validate the other variants. Use the same variant when building and serving a preview. LC and JC serve the backup workspace at `/` and `/mobile/`, and the matrix calculator at `/tools/matrix-calculator`. The hub emits its chooser at `/`. Open a synthetic Settings export to try flashcards, saved question practice, weekly timetable and tasks. Preview practice is held in memory. Private account adapters run in isolated test fixtures. See [ADR 0002](adr/0002-isolated-vite-preview.md).
