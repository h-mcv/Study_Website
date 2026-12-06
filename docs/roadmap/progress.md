# StudyLC Next progress

The [master specification](master-spec.md) governs this programme. The local copy is the 6,726-line file at GitHub commit `ded2eb4ec7215ea14c592328fbbb81aaeffe2358`, blob `0621ccc937c2393170b0f95b3ad25ed45b8cf35a`. The development branch is `codex/studylc-next`, based on the current checkout's `2d0b1f5812725cf24d303b697c1952b01d6cceec`. That commit is the rollback reference for this checkpoint. The upstream roadmap branch supplied the document only. Its older application code was not merged.

| Phase | Scope | Status |
| --- | --- | --- |
| 00 | Repository discovery, safety and baseline | PARTIALLY_VERIFIED |
| 01 | React, strict TypeScript and Vite foundation | VERIFIED |
| 02 | Typed services, state ownership and data safety | IN_PROGRESS |
| 03 | Incremental migration of every existing feature | NOT_STARTED |
| 04 | Mobile, PWA, public routes and parity gate | NOT_STARTED |
| 05 | Design system and components 01–18 | NOT_STARTED |
| 06 | Components 19–37 | NOT_STARTED |
| 07 | Components 38–50, models and full playground | NOT_STARTED |
| 08 | StudyLC Interactive and Sparky response infrastructure | NOT_STARTED |
| 09 | Integrated platform data foundations | NOT_STARTED |
| 10 | High-value public and integrated planning and grade tools | NOT_STARTED |
| 11 | Exam questions and marking | NOT_STARTED |
| 12 | Personalised learning intelligence | NOT_STARTED |
| 13 | Language learning | NOT_STARTED |
| 14 | Coursework, writing and future planning | NOT_STARTED |
| 15 | Interactive subject tools | NOT_STARTED |
| 16 | Shared UI adoption, public discovery and end-to-end integration | NOT_STARTED |
| 17 | Full verification and controlled release | NOT_STARTED |

## Checkpoint 2026-12-06

- Exam-marking work was present before this checkpoint in `study-prep/routes.js`, `supabase/config.toml`, `exam-archive/`, `scripts/index-exam-questions.mjs`, `supabase/functions/exam-marking/` and migration `0025`. Keep it separate from roadmap commits.
- The initial working-tree run of `npm test` on Node 24.17.0 passed 20 of 21. The failed test expects native catalogue entries removed from the pre-existing working-tree diff in `study-prep/routes.js`.
- Phase 00 evidence lives in the [migration baseline](../migration/parity-baseline.md) and [requirements matrix](requirements-matrix.md).

## Resume here

Start with `git status --short --branch`, [AGENTS.md](../../AGENTS.md), this tracker and the linked matrix. Use the local Phase 00 baseline for isolated development. Carry the remaining live and installed-device checks forward to the parity gate. Update the matrix with separate implementation and verification evidence after each checkpoint.

## Phase 00 implementation and evidence

- Code checkpoint `ebdfa1a` limits publication to browser assets and adds isolated build and browser regressions. The static builder now publishes an explicit set of browser assets, excluding backend sources and local workspace files. Existing public browser assets, standalone legacy paths and the optional exam archive remain supported. See [ADR 0001](../adr/0001-static-asset-boundary.md).
- Verified three variant builds and 22 of 22 tests in an isolated copy with the checkpoint changes. The active working tree has the separately documented catalogue failure. Compared retained built files with a clean build for each variant and confirmed byte equality.
- Captured nine isolated Chromium guest cases, including calculator interactions and both colour modes. The [baseline](../migration/parity-baseline.md) links screenshots, timings, evidence limits and known risks.
- Code checkpoint `09d3875` fixes the static homepage metadata. Public checks confirmed the three live variant hosts and both mobile manifests. The initial homepage canonicals for LC and JC pointed to SpeedyStudy. The brand build now emits the correct homepage canonical in the initial response. Route-specific calculator metadata still depends on the existing browser script.
- Added the baseline [feature map](../migration/feature-inventory.md), [data map](../migration/data-inventory.md), [route inventory](../migration/route-inventory.md) and source-linked [requirements matrix](requirements-matrix.md), including each of the 50 components. Design system, Interactive and Education implementation documentation remains due in its dependency phases.

## Phase 00 storage and mobile review checkpoint

- Starting revision `7b36216`. Audited the [auth/sync and mobile review actions](../migration/feature-inventory.md#auth-sync-and-mobile-review-entry-points) and recorded the [old-format synthetic flashcard fixture and storage keys](../migration/data-inventory.md#read-path-compatibility-fixture).
- The desktop and mobile cloud loaders now reject unreadable rows and failed requests before replacing browser state, clearing the dirty marker or initiating a write. Valid legacy rows still load. The mobile app now uses a single horizontal swipe handler with vertical-motion filtering.
- Verified all three builds and 32/32 Node tests in an isolated checkout. The active working tree passed 31/32 with the same existing catalogue failure. Isolated Chromium passed 11/11 cases, including guest review, one-card swipe with reduced motion, vertical gesture rejection, returning to the deck and persistence across reload for both mobile brands.

## Phase 00 service-worker checkpoint

- Commit `e9ae21b`. Added the [local scope, cache and offline baseline](../migration/parity-baseline.md#service-worker-follow-up) for LC and JC. Both workers keep authenticated requests and private responses out of Cache Storage, use separate cache lookups, and register by absolute scope. The root worker leaves mobile URLs to the mobile worker.
- Added a repeatable static action inventory for both legacy documents and mapped planner, curriculum, AI and tool entry points. Verified 38/38 Node tests in an isolated checkout, all three production-style static builds, and four local Chromium scope/update cases.
- The local inventories, fixture baseline, dependency order, risk register, route and surface map and rollback branch are documented. This clears the prerequisites for an isolated Phase 01 preview. Vercel dashboard settings, staging accounts, same-origin worker handoff stability and installed-device behaviours remain open for the parity gate. GitHub connector reads worked, and a read-only direct Git check succeeded outside the restricted sandbox.

## Phase 01 isolated React foundation

- Commit `0574ed4`. The isolated preview uses React 19.2.7, TypeScript 7.0.2 and Vite 8.4.1. LC and JC have separate web and mobile entry documents sharing one React shell and CSS theme. The hub chooser is a separate build variant. Build-time brand resolution is shared with the existing builder.
- `npm ci`, type checking, linting and a fresh JC build passed in a clean temporary copy. `npm run test:preview` built and browser-verified LC, JC and hub with direct paths, theme, back/refresh, noindex metadata and no storage writes. `npm audit` reported zero vulnerabilities after pinning the patched Vite release.
- The legacy build contract excludes the preview and shared tooling files. All three legacy builds and 38/38 tests passed in an isolated checkout. The GitHub Actions workflow and separate Vercel preview config are in the branch. A remote Vercel preview and a hosted CI run have not been verified.

## Phase 02 read-only storage and cloud adapters

- Added strict TypeScript adapters for existing browser snapshots and legacy cloud rows. They preserve unknown fields and incomplete decks, distinguish unavailable, invalid and absent data, withhold snapshots across account boundaries, and reject results after the caller cancels a stale cloud read.
- Verified nine adapter tests, type checking and linting. The complete isolated Node suite passed 47/47. The active checkout passed 46/47 with the same pre-existing catalogue failure. The [data model notes](../data-models.md#phase-02-read-only-compatibility-boundary) describe the separate-key storage limitation and future transport contract. Runtime wiring is still pending. The legacy app continues to own writes.

## Phase 02 scoped Supabase read transport

- Read-adapter checkpoint `5790658` provides the legacy local and cloud readers. The Supabase transport now reuses the existing client shape, selects the three legacy fields, applies account filtering and cancels superseded reads. Tests cover query scope, late replies across an account change, and sign-out cancellation.
- The complete isolated Node suite passed 50/50 and type checking and linting passed. The active checkout passed 49/50 with the existing catalogue failure. Tests use an injected Supabase client fixture. The app has not transferred auth or write ownership.

## Phase 02 verified isolated session and legacy draft safety

- Supabase transport checkpoint `cb599c8` feeds the isolated session service. Synthetic auth tests cover restoration, authoritative user verification, account changes, stale replies, password-recovery isolation, sign-out, and explicit guest-work review. Review is read-only. The React preview and legacy app keep their existing auth entry points.
- The legacy desktop and mobile editors retain unrelated, newer and foreign-owned backups after saves. Account changes preserve and close the outgoing editor and invalidate pending restores. Scoped reads skip explicitly foreign backups and keep older untagged data available under the existing recovery confirmation. Added saved review-state fixture coverage for both legacy readers.
- Verified all three legacy builds, strict type checking, linting and 68/68 tests in a clean source snapshot with the checkpoint changes. The active checkout passed 67/68 with the existing catalogue failure. Chromium passed 13/13 guest cases, including real IndexedDB restore and save on LC and JC desktop with unrelated backups retained.

## Phase 02 revision-guarded preference write

- Commit `ce45e63`. Session and draft-safety checkpoint `bd1761e` provided the verified read baseline. The new isolated writer changes only the existing sidebar preference. It refuses to dispatch without a verified account, a valid cloud row and a reconciled local cache or no local snapshot. One dispatch consumes the loaded baseline. Conflict or ambiguous response requires explicit refresh and review, with no automatic retry or rebase.
- Verified type checking, linting and 75/75 isolated Node tests. The active checkout passed 74/75 with the previous exam-marking catalogue failure. A separate disposable PostgreSQL integration test ran the existing SQL and passed for auth boundaries, stale revisions, data preservation and a dropped post-commit receipt. No new migration was applied to a hosted database.
- The prototype is not mounted in a React or legacy route. The legacy app remains the production write owner.

## Phase 02 typed legacy draft recovery

- Commit `dad7cc8` added a read-only repository for existing IndexedDB and localStorage draft backups. It isolates tagged account reads from explicit unowned recovery, uses the newest duplicate without discarding either copy, marks corrupt or unavailable sources, and supports cancellation. An absent database is left absent.
- Type checking, linting and the new Chromium fixture passed. The fixture uses actual IndexedDB and localStorage and verifies data retention, missing-database behaviour, correct account filtering, and cancellation. The preview CI job now includes the browser fixture. The repository is ready for integration with the isolated auth scope and eventual editor.

## Phase 02 isolated draft editor rehydration

- Commit `6bf8946` connects the typed reader to the verified study session in the React fixture. It restores manual term drafts in an editable view, preserves stable IDs and unknown fields, and clears the view and pending reads on identity changes. Unowned review requires a separate action. Other formats remain available in the legacy editor, which owns draft writes.
- `npm run test:drafts` passed both Chromium fixtures using synthetic data, including account switching, sign-out and unchanged backup contents. `npm run typecheck`, `npm run lint` and all 77 Node tests passed in an isolated source snapshot.
- Commit `9d0b612` ran `npm run test:drafts` with two same-origin Chromium tabs. A native storage event from a peer tab drives the synthetic auth callback for account switch and sign-out. The editor clears, account review stays scoped and backups remain byte-identical. Real Supabase SDK propagation awaits staging. `npm run test:preview` passed the LC, JC and hub smoke checks.

## Phase 02 cross-tab preference write verification

- Commit `b14ff38` used two same-origin Chromium tabs to load the same verified revision from a simulated endpoint. The first sidebar preference save succeeded, the stale second request returned a conflict and a retry stayed blocked until explicit refresh. The refreshed tab saw the saved preference. When the peer tab then wrote a dirty local snapshot, the writer blocked dispatch and preserved the local bytes. The browser test exercises client behaviour and complements the separate local PostgreSQL test of the actual RPC.
- Verified `npm run test:drafts`, `npm run typecheck`, `npm run lint` and 15 targeted Node tests for the study session, preference writer and draft recovery.

## Phase 02 offline, guest import and flashcard compatibility

- Commit `76e5a8f` added the isolated services and the corresponding tests.
- The isolated session now distinguishes cold offline and previously verified offline access. Warm offline shows only tagged local data for the current identity. Reconnect verifies identity, loads a fresh cloud revision and leaves dirty local data untouched. Chromium exercised disconnect and reconnect across two tabs. Node tests cover identity changes, unavailable auth and stale requests.
- The React fixture requires separate guest review and confirmation. Import validates the source against what was reviewed and only inserts into an account with a verified absent row. It preserves the browser copy after dispatch. The Chromium fixture verified review, cancel and confirmation. The local PostgreSQL integration test ran the existing RPC and confirmed a competing insert cannot replace the first copy. The fixture stays isolated from the live sign-in flow.
- The typed legacy library keeps original IDs, payloads and ordering while separating malformed and ambiguous records from available decks and cards. The extracted per-question review scheduler matches the legacy desktop and mobile transitions for representative sequences including first reviews, same-session retries, lapses and capped intervals.
- Verified `npm run typecheck`, `npm run lint`, `npm run test:drafts`, `npm run test:preview`, the local PostgreSQL integration test and all three clean legacy builds. The final clean source suite passed 91/91 Node tests. The active checkout passed 90/91 with the pre-existing exam-marking catalogue failure at `tests/study-prep.test.mjs:81`.

## Phase 02 saved study session recovery

- Commit `c579dc4` added the typed reader, React recovery view and review outcome extraction.
- The typed reader resolves saved sessions and question banks from a single legacy snapshot. It preserves original session and review IDs, the queue and retry queue, question position, answer and raw history. Missing, damaged or ambiguous references keep the record available for recovery. The React fixture restores short answers beside their original question, displays unlinked answers separately and keeps the device and verified account copies distinct.
- The typed outcome transition applies an already graded response to the legacy question, session and review-history records. It preserves the original references and answer and matches the live desktop and mobile transitions for the tested responses. The regression also verifies the 2,500-entry retention limit and keeps unrelated retained records intact.
- Verified `npm run typecheck`, `npm run lint`, `npm run test:drafts`, `npm run test:preview` and all 96 Node tests in a clean source snapshot. The active checkout passed 95/96 with the existing exam-marking catalogue failure. Chromium verified device and account answers, unlinked answer recovery, sign-out and unchanged dirty local storage.

## Phase 02 review checkpoint and validated marking

- Commit `3d5046f` added the review checkpoint, isolated marking flow and associated tests.
- The isolated checkpoint saves one already graded response against a verified account, exact stored cursor and cloud revision. It updates the original question, saved session and history while preserving unrelated state. A dirty local copy blocks dispatch. Competing writes and ambiguous receipts require an explicit refresh.
- The React fixture marks a saved account short answer or definition through the typed edge transport and offers a separate confirmation to save the resulting review. The transport validates bounded JSON and discards results after an identity change. Chromium used simulated AI and state endpoints. Local PostgreSQL verified a competing review and the loss of a receipt after the winning transaction committed.
- Verified `npm run typecheck`, `npm run lint`, `npm run test:drafts`, the local PostgreSQL integration test and all 104 Node tests in a clean source snapshot.

## Phase 02 structured draft and media inspection

- Commit `24a1717` added the structured inspection view and native media regression.
- The isolated recovery view shows saved structured card text, diagram element counts and inline photos from the current account's backups. It validates image type and signature and preserves unsupported media in the original record. The existing editor owns structured editing and saves.
- `npm run test:drafts` passed native IndexedDB image restoration, external image exclusion, stored bytes retention and cross-tab account scope. `npm run typecheck`, `npm run lint` and the three targeted Node draft tests passed.

## Phase 02 selective guest deck reconciliation

- Commit `75c67a3` added selective reconciliation and private deck import defaults.
- The isolated guest panel adds an explicitly selected set of independent text decks to an existing account at the verified revision. It leaves existing settings, history, decks and browser data intact. It keeps records with broken references, duplicate IDs, tombstones or linked study data in the guest source. Copied decks start private, including on the empty-account import path, because the legacy app automatically publishes decks without the private flag.
- Verified `npm run typecheck`, `npm run lint`, `npm run test:drafts`, `npm run test:preview`, the local PostgreSQL integration test and all three clean legacy builds. The clean Node suite passed 109/109. The active checkout passed 108/109 with the existing exam-marking catalogue failure.

## Phase 02 hosted auth verification harness

- Commit `0a2bd72` added the staged auth harness and structured response inspection.
- Added the [read-only hosted Supabase smoke check](../testing.md#hosted-supabase-authentication-smoke-check) for real SDK sign-in, two-tab account changes and sign-out, and account row authorisation in both directions. The configuration rejects production targets and privileged keys. The browser request filter permits staging auth and state reads. Hosted execution awaits a separately provisioned project and two disposable accounts.

## Phase 02 structured review responses

- The isolated viewer surfaces saved timeline order, diagram label positions, selected choices, and drawing descriptions and element counts. It validates timeline identity and permutation and drawing identity before inspection. Full diagram rendering and continuation remain with the legacy player.
- Verified `npm run typecheck`, `npm run lint`, `npm run test:drafts`, `npm run test:preview` and 114/114 Node tests in a clean source snapshot. Missing hosted staging configuration stops the auth harness before browser launch and is covered by configuration and route-filter unit tests.

## Phase 02 recovered drawings and dirty device exports

- Commit `fe0cb39` added the drawing previews and reviewed device export.
- The isolated draft and review viewers render supported saved whiteboard vectors, text and verified inline raster images on a Canvas. The backup retains unsupported assets and original IDs. Browser tests check painted pixels, image decoding and the saved review explanation.
- The dirty recovery panel compares the device and account data against the exact revision and permits a scoped device download after rechecking ownership and content. Identical JSON with a different object key order is treated as the same data. The dirty marker and both copies stay intact.
- Verified `npm run typecheck`, `npm run lint`, `npm run test:drafts` and 119/119 Node tests in a clean source snapshot.

## Phase 02 device backups and historical account copies

- Commit `5499319` added both backup readers and download views.
- The isolated recovery panels can inspect and download both the legacy account-keyed device backup and an older cloud snapshot. The cloud list fetches metadata in bounded pages and retrieves the payload only for a selected backup. Identity changes cancel outstanding requests and invalidate download handles. The local export rechecks the exact stored backup bytes.
- Verified `npm run typecheck`, `npm run lint`, `npm run test:drafts`, `npm run test:preview`, local PostgreSQL and all three clean legacy builds. The clean source suite passed 123/123 Node tests. The active checkout passed 122/123 with the existing exam-marking catalogue failure. Local PostgreSQL verified account-only history access with the checked-in table policies.

## Phase 02 selective deck restoration from older copies

- The isolated backup panels restore explicitly selected independent text decks from a reviewed device backup or historical account copy. The command appends private copies with original IDs and rejects conflicting or tombstoned decks, changed backup sources, unsynced local data and stale account revisions. Existing decks, history and backup records remain intact.
- Verified `npm run typecheck`, `npm run lint`, `npm run test:drafts`, `npm run test:preview`, local PostgreSQL and 126/126 Node tests in a clean source snapshot. The active checkout passed 125/126 with the existing exam-marking catalogue failure.

## Next dependency-ready work

Run the hosted smoke check against an isolated staging project with two disposable accounts when available. The next local compatibility work is to read eligible Community and legacy shared-set copies through existing owner boundaries for recovery assessment. Linked records, offline writes and full diagram interaction remain open. Phase 03 remains behind the Phase 02 safety gate.
