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
