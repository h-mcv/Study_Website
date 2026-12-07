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

The `npm run test:drafts` browser suite also exercises preference write safety with two tabs and a simulated revision endpoint. It checks stale revision conflicts, explicit refresh, and protection of a dirty legacy snapshot written by a peer tab. Chromium's offline switch verifies read-only local access and a fresh baseline on reconnect. The React guest import fixture checks that review and cancel leave storage alone, and that explicit confirmation copies the complete snapshot while keeping the source. The local PostgreSQL integration test verifies that an insert-only import cannot replace a row created by another writer.

Run `node --test tests/study-session.test.mjs tests/typed-legacy-storage.test.mjs tests/typed-legacy-flashcard-library.test.mjs` for offline startup, identity changes, cancelled reconnect reads, import review guards and legacy library recovery cases.

Run `node --test tests/flashcard-review-scheduling.test.mjs` to compare the typed question, session and review-history transitions with the actual desktop and mobile functions. The regression covers score thresholds, repeated answers in one session, lapses, mastery, capped intervals, feedback, retention and stable source references.

Run `node --test tests/legacy-review-sessions.test.mjs` to check original queue order, retry references, the saved cursor and pending answers. The synthetic fixture includes incomplete records and verifies that missing or ambiguous references cannot move a saved answer to a different question. The `npm run test:drafts` Chromium suite also restores saved answers from distinct device and account copies, exposes an unlinked answer for recovery and clears private review data on sign-out.

Run `node --test tests/legacy-review-response.test.mjs` for timeline identity and permutation checks, diagram label positions, drawings and selected choices. Chromium also verifies the student's original timeline order in the account copy.

Run `node --test tests/legacy-board.test.mjs tests/study-recovery.test.mjs` for whiteboard geometry, safe media classification, structural comparisons and exact ownership and revision checks. Chromium verifies painted vector pixels and inline raster decoding, and checks that a changed dirty snapshot requires a new comparison before download.

Run `node --test tests/study-history.test.mjs tests/study-recovery.test.mjs` for metadata pagination, selected snapshot validation, account changes and byte-for-byte export of the old device backup. Chromium covers both read-only backup views and the local PostgreSQL integration test verifies the checked-in history table's owner-only SELECT policy and denied deletes. The PostgreSQL fixture skips the hosted job scheduler.

Run `node --test tests/study-deck-backup-recovery.test.mjs` for selection, source and destination revision guards. Chromium exercises private deck restoration after choosing a historical backup. Local PostgreSQL verifies that a competing restore cannot append over a newer revision.

Run `node --test tests/study-shared-copies.test.mjs` for verified ownership, source changes, cancellation and card comparison. Chromium uses simulated endpoints to exercise separate Community and older shared-set results and the scoped download. The local PostgreSQL integration test verifies the checked-in legacy shared-set ownership policy. The hosted checks below exercise both sources.

Run `node --test tests/review-checkpoint.test.mjs tests/study-ai-review.test.mjs` for ownership, cursor and revision checks, response validation and cancellation. The Chromium suite exercises marking and saving as separate user actions with a simulated endpoint. The disposable PostgreSQL test verifies competing review writes and an ambiguous acknowledgement after a real commit.

Run `node --test tests/guest-deck-reconciliation.test.mjs` for private copies, selection validation, tombstones and dataset collisions. The Chromium suite verifies that selection alone leaves the account untouched and that confirmation appends only the chosen private decks. The disposable PostgreSQL test checks that a stale selective import cannot replace the winning copy.

## Hosted Supabase authentication smoke check

Use an isolated hosted Supabase project with the existing study state read policies, two distinct disposable email/password accounts, and one synthetic `study_state` row per account. Use a local browser UMD bundle of the Supabase JS SDK as served by the legacy app. Supply the following through the local environment or secret store.

| Variable | Value |
| --- | --- |
| `STUDY_STAGING_URL` | Exact HTTPS origin of the isolated Supabase project |
| `STUDY_STAGING_PROJECT_REF` | That project's reference |
| `STUDY_STAGING_PUBLIC_KEY` | The staging publishable key or legacy anon key |
| `STUDY_STAGING_SDK_BUNDLE` | Local path to the browser UMD bundle |
| `STUDY_STAGING_EMAIL_A`, `STUDY_STAGING_PASSWORD_A` | First disposable account |
| `STUDY_STAGING_EMAIL_B`, `STUDY_STAGING_PASSWORD_B` | Second disposable account |

Run `node tests/browser/staging-auth.mjs` with Chromium available. It uses two tabs in a disposable browser context and verifies signed-out state, own-row reads, denial of the other account's row and propagation of account changes and sign-out. The request filter permits the staging auth endpoints and read-only StudyLC state reads. It rejects the production reference and privileged keys before launching Chromium. The credentials stay in the local test environment. [Supabase password sign-in](https://supabase.com/docs/reference/javascript/auth-signinwithpassword) and [local sign-out](https://supabase.com/docs/reference/javascript/auth-signout).

Run `node tests/integration/staging-rest.mjs` for the deployed CAS and sharing policy checks. This script writes synthetic data and accepts only project `qsvttqhjbrxoqynwvqwt` and the disposable smoke-account email format. Run `node tests/browser/staging-preview.mjs` with the staging publishable key to verify the built React views. This browser check uses a synthetic task per account (`fixture-a` and `fixture-b`), an initial history row for account A, a synthetic legacy shared set and the `Hosted recovery fixture` Community deck owned by A.

Add `--write` to the staging preview check to run planner and flashcard writes against the disposable accounts. It uses independent browser contexts, drops one RPC response after the database commits, verifies a stale save cannot win and resumes a saved question on another device. The staged accounts retain synthetic records for inspection. Run `node --test tests/{account-study-writer,planner-workspace,study-session,review-checkpoint}.test.mjs` for local checks of command and account boundaries.

Staging recorded baseline `20261207123213` for the 25 working-tree migration files through `0025`, followed by `20261207123320` for Community. The legacy filename prefixes `0010` and `0014` have duplicate versions. Use the explicitly targeted staging migration history when continuing this project. A linked CLI push from the repository would pick up the production-oriented configuration and the duplicate local versions.

Run `npm run test:drafts` after installing Chromium with Playwright, or set `STUDY_CHROME_BIN` to an existing executable. Native IndexedDB and localStorage assertions cover missing-database reads, duplicate copies, owner and unowned scopes, corruption, cancellation and retention. The React fixture uses synthetic auth to exercise verification, manual editor restoration, read-only structured draft inspection, inline photo previews and explicit unowned recovery. A second same-origin tab drives the account switch and sign-out using native storage events. Hosted Supabase auth propagation needs a separate staging check. Run `node --test tests/draft-recovery.test.mjs` for late IndexedDB replies, retained legacy fields and media URL classification.
