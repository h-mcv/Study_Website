# Testing

## Current checks

- `npm test` runs the Node 24 test suite. `tests/audit-regressions.test.mjs` exercises both bundles' inline syntax and synthetic state for stale writes, cross-account isolation, failed sign-out, recovery races and stable chat paging. `tests/study-prep.test.mjs` covers selected deterministic educational calculations and tool catalogue routing.
- `node --test tests/legacy-storage.test.mjs` exercises both actual inline loaders with a synthetic older snapshot, incomplete deck, valid cloud row, rejected read and malformed cloud rows. It checks stable IDs, recovery metadata and retention of local cache and revision.
- `node --test tests/site-build.test.mjs` builds LC, JC and the hub in a disposable temporary fixture. It covers branded titles and sitemap origins, synthetic Search Console metadata, LC-only sitemap entries, private route exclusion, required assets, unchanged mobile identity paths/scope and exclusion of hidden and workspace files.
- `SITE_VARIANT=lc npm run build`, `SITE_VARIANT=jc npm run build` and `SITE_VARIANT=hub npm run build` exercise the current build artifact. Build sequentially if sharing the same checkout.

An isolated copy of the pre-checkpoint commit passes all 21 original tests. The first static-build checkpoint passed 22/22. The storage and mobile review checkpoint passed 32/32 in an isolated checkout and 11/11 Chromium guest checks. In the active working tree the pre-existing edits to `study-prep/routes.js` remove fixtures expected by the native catalogue test, so the complete working-tree suite has one known failure.

See [parity baseline](migration/parity-baseline.md) for browser evidence and gaps. Future tests requiring a real authenticated flow must target disposable accounts in an explicitly isolated staging project. Browser checks should capture public-to-account, draft recovery, review/resume, timelines, PDF viewing, sharing and brand-specific navigation. Add historical fixtures from schemas and synthetic values, never production copies.

Use `node --test tests/service-workers.test.mjs` for worker request/response exclusions. Use `node tests/browser/legacy-pwa.cjs <artifacts-dir>` with the same Playwright configuration as the legacy browser baseline to test root and mobile workers on loopback. Off-origin requests are blocked and the SDK is replaced with an inline guest stub, so follow the [baseline](migration/parity-baseline.md#service-worker-follow-up) for remaining device and deployment checks.

For the React preview, run `npm ci`, `npm run typecheck`, `npm run lint`, `npx playwright install chromium` and `npm run test:preview`. The latter builds all variants independently under a temporary path and serves them through Vite. It checks brand, scope, theme, back/refresh, noindex HTML, old routes returning 404 within the isolated preview, no external requests and no writes to local storage. For an existing Chromium installation set `STUDY_CHROME_BIN` to its executable. The GitHub Actions workflow runs the preview and legacy build checks as separate jobs.

Phase 02 adds `node --test tests/typed-legacy*.test.mjs` to exercise the strict TypeScript read adapters with synthetic browser and cloud ports. It covers the existing incomplete-deck fixture, identity mismatches, guest import confirmation, unavailable or invalid data, observed storage races and cancelled account reads.

Use `node --test tests/supabase-study-reader.test.mjs` to verify the Supabase transport query, account filtering and cancellation using an injected SDK fixture. No production requests are made.

Run `node --test tests/study-session.test.mjs tests/legacy-draft-backup.test.mjs tests/legacy-storage.test.mjs` for the injected auth-session flow and synthetic draft/session storage cases. These tests cover identity verification, stale responses, guest-work review, backup cleanup and preservation of saved review state through mocked auth and IndexedDB. The legacy Chromium harness also restores and saves a synthetic deck on each desktop brand using real IndexedDB. Staging auth and installed-device checks remain separate.

Use `node --test tests/study-settings-writer.test.mjs tests/study-session.test.mjs` to verify the guarded preference command and explicit refresh. To exercise the checked-in SQL with a disposable local PostgreSQL engine, set `STUDY_PGLITE_MODULE` to the absolute entry point of an installed PGlite package and run `node --test tests/integration/study-state-cas.test.mjs`. The test applies the existing state, revision and rollout SQL to memory with synthetic auth claims. It verifies anonymous and wrong-owner denial, revision conflicts and reconciliation after a lost response. It makes no hosted Supabase requests.

Run `npm run test:drafts` after installing Chromium with Playwright, or set `STUDY_CHROME_BIN` to an existing executable. It bundles the typed draft reader for a disposable same-origin browser fixture. Native IndexedDB and localStorage assertions cover missing-database reads, duplicate copies, owner and unowned scopes, corruption, cancellation and retention. The preview CI job includes this browser check.
