# Testing

## Current checks

- `npm test` runs the Node 24 test suite. `tests/audit-regressions.test.mjs` exercises both bundles' inline syntax and synthetic state for stale writes, cross-account isolation, failed sign-out, recovery races and stable chat paging. `tests/study-prep.test.mjs` covers selected deterministic educational calculations and tool catalogue routing.
- `node --test tests/site-build.test.mjs` builds LC, JC and the hub in a disposable temporary fixture. It covers branded titles and sitemap origins, synthetic Search Console metadata, LC-only sitemap entries, private route exclusion, required assets, unchanged mobile identity paths/scope and exclusion of hidden and workspace files.
- `SITE_VARIANT=lc npm run build`, `SITE_VARIANT=jc npm run build` and `SITE_VARIANT=hub npm run build` exercise the current build artifact. Build sequentially if sharing the same checkout.

An isolated copy of the pre-checkpoint commit passes all 21 original tests. Applying only the builder and new build test to that copy passes all 22. In the active working tree the pre-existing edits to `study-prep/routes.js` remove fixtures expected by the native catalogue test, so the complete working-tree suite has one known failure.

See [parity baseline](migration/parity-baseline.md) for browser evidence and gaps. Future tests requiring a real authenticated flow must target disposable accounts in an explicitly isolated staging project. Browser checks should capture public-to-account, draft recovery, review/resume, timelines, PDF viewing, sharing and brand-specific navigation. Add historical fixtures from schemas and synthetic values, never production copies.
