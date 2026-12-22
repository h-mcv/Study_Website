# Master requirements matrix

The source is the [master specification](master-spec.md). Each numbered contract and component has a stable ID. A row includes every subrequirement until the next numbered contract in that section. Before marking a row verified, split its acceptance criteria into stable child IDs and link the code and tests for each. Existing legacy behaviour does not count as completion of a new roadmap contract.

The phase column links each requirement to §0.6. The [progress tracker](progress.md) sets P0–P3 execution priorities. The [independent backlog](chatgpt-backlog.md) identifies fixture-driven work that can proceed from GitHub. Safety, parity and approval gates still apply to the work that depends on them. All applicable rows are required. Separate implementation and verification columns use the status vocabulary defined in §0.5. A dash in evidence means it still needs to be recorded.

Surface labels are applicability, not test results. **All** covers LC, JC, both flashcard PWAs and ordinary mobile browser, with guest and signed-in where relevant. **Web** covers LC and JC web including ordinary mobile browser. **LC web** is Leaving Certificate only because the underlying curriculum or CAO rules are LC-specific. **Private** denotes account data or privileged actions. **By use** means a shared component or contract whose exact applicable routes and access modes follow its consuming feature. The [route inventory](../migration/route-inventory.md) tracks existing entry points separately.

## Verified checkpoint items

| ID | Source contract | Phase | Surface | Implementation | Verification | Code, tests and evidence |
| --- | --- | --- | --- | --- | --- | --- |
| MASTER-05.01 | [Durable master document](master-spec.md#L95) | 00 | All | VERIFIED | VERIFIED | Complete 6,726-line file with Git blob hash recorded in [progress](progress.md) |
| ARCH-15.58.01 | [Static assets and publish boundary](master-spec.md#L5955) | 00 | All | VERIFIED | VERIFIED | [ADR 0001](../adr/0001-static-asset-boundary.md), `scripts/build-site.mjs`, `tests/site-build.test.mjs`; builds pass for LC, JC and hub |
| ARCH-10.32.01 | [Homepage canonical domain](master-spec.md#L1720) | 00 | LC and JC web | VERIFIED | VERIFIED | `scripts/build-site.mjs`, `tests/site-build.test.mjs`; verified in built HTML. Live finding recorded in [baseline](../migration/parity-baseline.md) |
| ARCH-13.40.01 | [Legacy build regression](master-spec.md#L5614) | 00 | All | VERIFIED | VERIFIED | Synthetic all-variant build test passes; isolated checkpoint suite 22/22 |
| ARCH-13.44.01 | [Read legacy IDs and retain incomplete decks](master-spec.md#L5687) | 00 | All | VERIFIED | VERIFIED | [Synthetic fixture](../../tests/fixtures/legacy-flashcard-state.json) and `tests/legacy-storage.test.mjs` exercise both inline readers |
| ARCH-13.44.02 | [Failed cloud read retains the local copy](master-spec.md#L5687) | 00 | All | VERIFIED | VERIFIED | Both inline `loadCloudState` paths and `tests/legacy-storage.test.mjs` verify snapshot, revision and dirty-marker preservation in the tested failure cases |
| ARCH-08.28.01 | [Mobile guest deck review and swipe](master-spec.md#L1628) | 00 | LC and JC mobile PWA routes | VERIFIED | VERIFIED | `mobile/index.html`, `tests/browser/legacy-baseline.cjs`; Chromium touch emulation with reduced motion, vertical gesture, deck exit and reload. Installed device verification remains open |
| ARCH-08.29.01 | [Local worker scope, caching and update](master-spec.md#L1648) | 00 | LC and JC web and mobile routes | VERIFIED | VERIFIED | `sw.js`, `mobile/sw.js`, `tests/browser/legacy-pwa.cjs`; four isolated loopback cases with synthetic guest bootstrap. Installed handoff and real device verification remain due |
| ARCH-11.35.01 | [Exclude authenticated/private traffic from worker caches](master-spec.md#L5437) | 00 | LC and JC web and mobile routes | VERIFIED | VERIFIED | `tests/service-workers.test.mjs` exercises both workers, private/no-store policies, auth header, permitted CDN and scope boundaries |
| ARCH-03.06.01 | [Locked React, strict TypeScript and Vite](master-spec.md#L812) | 01 | Preview LC, JC and hub | VERIFIED | VERIFIED | `package-lock.json`, `tsconfig.json`, `vite.config.ts`; clean npm install, typecheck, lint and all variant builds pass |
| ARCH-05.10.01 | [Isolated web and mobile preview entry points](master-spec.md#L1151) | 01 | LC and JC web and mobile, hub web | VERIFIED | VERIFIED | [ADR 0002](../adr/0002-isolated-vite-preview.md), `preview/`, `tests/browser/preview.mjs`; legacy builds exclude preview |
| ARCH-15.58.02 | [Separate Vercel preview setup](master-spec.md#L5955) | 01 | Preview only | VERIFIED | PARTIALLY_VERIFIED | `vercel.preview.json` and [deployment guide](../deployment.md); local built-artifact serving passed. Remote deployment pending |
| ARCH-05.12.01 | [Typed browser read compatibility](master-spec.md#L1188) | 02 | Browser storage across LC and JC surfaces | VERIFIED | VERIFIED | `preview/src/data/legacy-storage.ts`, `tests/typed-legacy-storage.test.mjs`; synthetic compatibility, identity and observed-race tests. Runtime integration pending |
| ARCH-05.12.02 | [Typed legacy cloud read contract](master-spec.md#L1188) | 02 | Signed-in LC and JC surfaces | VERIFIED | VERIFIED | `preview/src/data/legacy-cloud-state.ts`, `tests/typed-legacy-cloud-state.test.mjs`; exact revisions, wrong-account refusal, failed load and cancellation. Standalone Supabase transport verified in ARCH-05.12.03. Staging and auth wiring pending |
| ARCH-05.12.03 | [Owner-filtered and cancellable Supabase read](master-spec.md#L1188) | 02 | Signed-in LC and JC surfaces | VERIFIED | VERIFIED | `preview/src/data/supabase-study-reader.ts`, `tests/supabase-study-reader.test.mjs`; injected SDK fixture, no live or staging auth wiring |
| ARCH-05.12.04 | [Verified account boundary for read adapters](master-spec.md#L1188) | 02 | Isolated web and PWA session integration | VERIFIED | VERIFIED | `preview/src/data/study-session.ts`, `tests/study-session.test.mjs`; injected auth fixture checks account restore, stale results and guest review. Hosted auth verification remains due |
| ARCH-07.16.01 | [Preserve separate legacy draft backups](master-spec.md#L1305) | 02 | LC and JC web and mobile legacy editors | VERIFIED | VERIFIED | Both inline editors and `tests/legacy-draft-backup.test.mjs`; same-subject cleanup, known-owner filtering, malformed fallback and delayed restore. Chromium verified restore and save against real IndexedDB on LC and JC desktop |
| ARCH-13.44.03 | [Preserve legacy review state on read](master-spec.md#L5687) | 02 | LC and JC desktop and mobile legacy readers | VERIFIED | VERIFIED | `tests/legacy-storage.test.mjs`; old session IDs, question queue, pending answer and history references survive both readers. End-to-end resume remains due |
| ARCH-05.12.05 | [Revision-guarded preference command](master-spec.md#L1188) | 02 | Isolated signed-in LC and JC account service | VERIFIED | VERIFIED | `preview/src/data/study-settings-writer.ts`, `tests/study-settings-writer.test.mjs`, `tests/integration/study-state-cas.test.mjs`; local PostgreSQL revision, account and ambiguous receipt checks. Production wiring pending |
| ARCH-07.16.02 | [Read-only compatibility repository for legacy drafts](master-spec.md#L1305) | 02 | Synthetic LC and JC web and mobile recovery | VERIFIED | VERIFIED | `preview/src/data/legacy-draft-reader.ts` and `tests/browser/draft-reader.mjs` exercise native IndexedDB and localStorage |
| ARCH-07.16.03 | [Verified-account draft editor rehydration](master-spec.md#L1305) | 02 | Isolated React fixture | VERIFIED | VERIFIED | Manual term drafts restore in Chromium under synthetic auth. A peer tab triggers account switch and sign-out using native storage events and clears the editor. Unowned recovery is explicit. Legacy editors handle other formats and remain the draft writers |
| ARCH-13.44.04 | [Concurrent preference writes preserve the new revision and local work](master-spec.md#L5687) | 02 | Isolated Chromium account service | VERIFIED | VERIFIED | Two Chromium tabs share a simulated revision endpoint. A stale write conflicts and requires refresh. A dirty local snapshot written by a peer tab blocks dispatch. SQL is verified separately in local PostgreSQL |
| ARCH-05.12.06 | [Offline identity boundary and fresh reconnect baseline](master-spec.md#L1188) | 02 | Isolated session and Chromium | VERIFIED | VERIFIED | `study-connectivity.ts`, `study-session.ts`, `tests/study-session.test.mjs` and the Chromium fixture. Cold offline hides private data. Warm offline retains only the verified account's local copy. Reconnect verifies identity and reads a new revision |
| ARCH-05.12.07 | [Confirmed guest import into a verified empty account](master-spec.md#L1188) | 02 | Isolated session and React fixture | VERIFIED | VERIFIED | `study-guest-import.ts`, `GuestImportPanel.tsx` and Node, Chromium and local PostgreSQL tests. The browser copy stays intact, decks start private and the insert cannot replace existing account data |
| ARCH-05.12.08 | [Reconcile selected guest decks into an existing account](master-spec.md#L1188) | 02 | Isolated session and React fixture | VERIFIED | VERIFIED | `deck-copy-reconciliation.ts`, Node, Chromium and local PostgreSQL tests. Appends selected independent text decks privately under an exact revision. Linked or conflicting data and hosted verification remain open |
| ARCH-07.16.04 | [Recoverable legacy flashcard library read](master-spec.md#L1305) | 02 | Typed flashcard library projection | VERIFIED | VERIFIED | `legacy-library.ts` and `tests/typed-legacy-flashcard-library.test.mjs`; preserves IDs, raw payloads and ordering. Isolates incomplete, duplicate and invalid entries. Review migration and card-format rendering remain open |
| ARCH-07.16.05 | [Inspect structured drafts and recover inline images](master-spec.md#L1361) | 02 | Isolated React draft inspection | VERIFIED | VERIFIED | `legacy-draft-inspection.ts`, Node unit tests and native IndexedDB in Chromium. Account scope controls visibility. Original media bytes and unsupported payloads remain intact. Editing and rendering structured cards remain due |
| ARCH-07.17.01 | [Extract the existing per-question scheduling transition](master-spec.md#L1385) | 02 | Legacy desktop and mobile algorithm in an isolated module | VERIFIED | VERIFIED | `review-scheduling.ts` and `tests/flashcard-review-scheduling.test.mjs`; representative answer sequences match both inline schedulers. Live adoption, session progression and history writes remain due |
| ARCH-07.17.02 | [Recover a saved queue, question position and answer](master-spec.md#L1385) | 02 | Isolated legacy reader and React fixture | VERIFIED | VERIFIED | `legacy-review-sessions.ts`, `SavedReviewSessions.tsx` and Node and Chromium tests. Original IDs and references stay intact. Broken references expose the text answer separately. Device and account copies remain distinct. Live player integration and structured answer rendering remain due |
| ARCH-07.17.03 | [Apply already graded reviews to the existing history and session models](master-spec.md#L1385) | 02 | Isolated review transition | VERIFIED | VERIFIED | `review-outcome.ts` and `tests/flashcard-review-scheduling.test.mjs` match both legacy implementations, preserve original IDs and reference associations, and retain the history limit. Live persistence and review submission remain due |
| ARCH-07.17.04 | [Save one graded review against the original cursor and cloud revision](master-spec.md#L1385) | 02 | Isolated account service and Chromium fixture | VERIFIED | VERIFIED | `review-checkpoint.ts` and Node, Chromium and local PostgreSQL tests. Protects unrelated data, blocks dirty local copies and handles stale or ambiguous receipts. Hosted and live player verification are due |
| ARCH-07.17.05 | [Restore saved structured responses for inspection](master-spec.md#L1385) | 02 | Isolated saved review view | VERIFIED | VERIFIED | `legacy-review-response.ts`, Node regressions and Chromium timeline restoration. Preserves sequence order, label positions and matched choices. Drawing rendering and interactive continuation remain open |
| ARCH-07.16.06 | [Render recovered legacy drawing previews](master-spec.md#L1305) | 02 | Isolated draft and review viewers | VERIFIED | VERIFIED | `legacy-board.ts` and `LegacyBoardPreview.tsx` draw validated legacy vectors, labels and inline raster images. Tests cover Canvas pixels, geometry, skipped unsafe assets and account-scoped display |
| ARCH-07.16.07 | [Restore selected private deck copies from account backups](master-spec.md#L1361) | 02 | Isolated device and historical account backup panels | VERIFIED | VERIFIED | `study-deck-backup-recovery.ts`, Node, Chromium and local PostgreSQL tests. Appends eligible standalone text decks through a verified revision. Current data, tombstones and backup bytes are preserved |
| ARCH-07.23.01 | [Assess recovery from owned Community and older shared-set copies](master-spec.md#L1544) | 02 | Staging signed-in recovery panel | VERIFIED | VERIFIED | `study-shared-copies.ts`, `0026_community_decks.sql` and hosted REST and Chromium checks verify owned recovery, legacy sharing policy and Community publication and mutation boundaries |
| ARCH-05.12.09 | [Compare and export dirty local work against an exact cloud revision](master-spec.md#L1188) | 02 | Isolated signed-in recovery panel | VERIFIED | VERIFIED | `study-recovery.ts`, Node and Chromium tests. Identifies divergent or identical copies, rechecks pending local work on export, preserves local metadata and account data |
| ARCH-05.12.10 | [Read and export account-scoped device backups and historical snapshots](master-spec.md#L1188) | 02 | Isolated account recovery panels | VERIFIED | VERIFIED | `study-history.ts`, `study-recovery.ts`, Node, Chromium and local PostgreSQL tests. Validates owner and selected history identity, checks exact legacy device backup bytes, cancels stale reads and leaves existing copies intact. Hosted verification remains due |
| ARCH-11.35.02 | [Validate scoped AI short-answer marks](master-spec.md#L5437) | 02 | Isolated signed-in short answers and definitions | VERIFIED | VERIFIED | `study-ai-json.ts` and `short-answer-review.ts`, Node and Chromium tests with fake replies. Bounded input, schema checks, discarded stale responses and explicit save. Existing edge configuration stays authoritative |
| ARCH-11.35.03 | [Verify hosted auth ownership and cross-tab propagation](master-spec.md#L5437) | 02 | Isolated hosted Supabase staging | VERIFIED | VERIFIED | `tests/browser/staging-auth.mjs` verifies the real SDK, both directions of account isolation, sign-in and sign-out using two synthetic staging accounts |
| ARCH-05.12.12 | [Verify hosted revisions and mount account reads in the React preview](master-spec.md#L1188) | 03 | Staging REST and built LC web/mobile preview | VERIFIED | VERIFIED | `tests/integration/staging-rest.mjs` verifies account, CAS and recovery policies. `tests/browser/staging-preview.mjs` checks the mounted planner and recovery views across web/mobile tabs and offline reconnect |
| ARCH-05.12.11 | [Protect device work when sync metadata is incomplete or inconsistent](master-spec.md#L1188) | 02 | Isolated signed-in LC and JC account service | VERIFIED | VERIFIED | `study-write-baseline.ts`, `study-recovery.ts`, Node regressions and `test:drafts` cover inconsistent local/cloud data at the same revision, blocked dispatch and scoped device export |
| ARCH-07.16.08 | [Flip through the text cards in an explicitly opened backup](master-spec.md#L1305) | 03 | LC and JC web and mobile previews | VERIFIED | VERIFIED | `FlashcardStudy.tsx` uses the typed library projection. `test:preview` covers deck search, flipping, original order, a malformed backup, excluded decks and no storage writes |
| ARCH-07.25.01 | [Matrix calculator in the React preview](master-spec.md#L1576) | 03 | LC and JC web previews | VERIFIED | VERIFIED | `MatrixCalculator.tsx` reuses `study-prep/math.js`. `test:preview` covers result, calculation errors and direct loading on both brands. Hosted preview routing and public parity remain due |
| ARCH-07.16.09 | [Study sectioned and structured cards](master-spec.md#L1305) | 03 | LC and JC web and mobile previews | VERIFIED | VERIFIED | `backup-decks.ts`, `StudyCardAnswer.tsx` and `FlashcardStudy.tsx`. Node and browser cover validated placement, nested sections, structured models and blocked external media |
| ARCH-07.17.06 | [Practise card types and resume questions from an opened backup](master-spec.md#L1385) | 03 | LC and JC web and mobile previews | VERIFIED | VERIFIED | `FlashcardTest.tsx`, `SavedReviewPractice.tsx` and the existing saved-session reader. Node compares list scoring against both legacy surfaces. Chromium covers retry, restored cursor and pending answer, and local practice. Account-backed writes and live AI tests remain due |
| ARCH-07.18.01 | [Read a regular weekly timetable and plan from saved tasks](master-spec.md#L1421) | 03 | LC and JC web and mobile previews | VERIFIED | VERIFIED | `PlannerCalendar.tsx` and `PlannerTasks.tsx` use the shared planner model. Node and Chromium verify overnight slots, dated-event exclusion, completion filters and timed study blocks |
| ARCH-07.18.02 | [Dated recurrence, holidays and skipped occurrences](master-spec.md#L1421) | 03 | LC and JC web and mobile previews | VERIFIED | VERIFIED | `planner-calendar.ts` and `planner-workspace.test.mjs` compare legacy schedules, including the term boundary and the DST weekend. Chromium covers dated edits and skip/restore |
| ARCH-07.18.03 | [Persist planner edits through a scoped repository](master-spec.md#L1421) | 03 | LC and JC local previews | VERIFIED | VERIFIED | `planner-repository.ts` and `planner-commands.ts`. Checked cross-tab revisions, reload, record identity, empty-only import, subject assignment, estimates, time cushions and saved study blocks |
| ARCH-07.18.04 | [Plan personal exam sittings and export the calendar](master-spec.md#L1421) | 03 | LC and JC web and mobile previews | VERIFIED | VERIFIED | `PlannerSettings.tsx` and existing `examCalendar` logic. Chromium covers adding a sitting and Dublin summer-time export. Official timetable data and full exam-period editing remain separate |
| ARCH-07.25.02 | [Graph plotter in the React preview](master-spec.md#L1576) | 03 | LC and JC web previews | VERIFIED | VERIFIED | `GraphPlotter.tsx` reuses `study-prep/math.js` and `study-prep/plots.js`. Chromium covers direct loading, canvas, sample values and invalid bounds |
| ARCH-07.25.03 | [Probability and chemical equation calculators in the React preview](master-spec.md#L1576) | 03 | LC and JC web previews | VERIFIED | VERIFIED | `test:preview` covers both branded tool paths, binomial and Poisson calculations, balancing and invalid input. Both tools use `study-prep/math.js` |
| ARCH-05.12.13 | [Guard cloud edits and review competing device revisions](master-spec.md#L1188) | 03 | Staging web/mobile preview | VERIFIED | VERIFIED | `account-study-writer.ts` and hosted Chromium verify exact revisions, conflict detection, missing receipts and explicit cross-device refresh |
| ARCH-07.16.10 | [Create and edit private text decks](master-spec.md#L1305) | 03 | Staging account flashcards | VERIFIED | VERIFIED | `flashcard-commands.ts` and hosted browser verify private creation, rename and text edits; stable identifiers and structured records retained |
| ARCH-07.16.11 | [Edit sectioned and structured private cards](master-spec.md#L1305) | 03 | Staging account flashcards | IN_PROGRESS | PARTIALLY_VERIFIED | All legacy formats have typed editor fields. Staging verified lists, drawings and owner MP3 playback. Full drawing and card-type interaction parity remain open |
| ARCH-05.12.14 | [Keep and reconcile private deck edits made offline](master-spec.md#L1188) | 03 | Previously verified staging account | VERIFIED | VERIFIED | `offline-deck-edits.ts` and staging Chromium cover reconnect after unrelated changes, conflicting same-deck changes and download of the preserved device copy |
| ARCH-07.17.07 | [Persist supported study tests and resume from another device](master-spec.md#L1385) | 03 | Staging account saved tests | VERIFIED | VERIFIED | `stored-study-commands.ts` and staged Chromium verify saved answers, grading, retry, scheduler/history updates and the completed summary |
| ARCH-07.18.05 | [Account planner writes and study overview](master-spec.md#L1421) | 03 | Staging account and local preview | VERIFIED | VERIFIED | `planner-repository.ts`, `PlannerOverview.tsx` and hosted Chromium exercise verified planner saves, agenda/deadline navigation and lost-receipt recovery |

## Governing contracts

| ID | Source contract | Phase | Surface | Implementation | Verification | Code, tests and evidence |
| --- | --- | --- | --- | --- | --- | --- |
| MASTER-01 | [Project and desired outcome](master-spec.md#L9) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| MASTER-02 | [Precedence: how to interpret this combined specification](master-spec.md#L32) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| MASTER-03 | [Product variants: one codebase, four intended experiences](master-spec.md#L48) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| MASTER-04 | [Non-negotiable engineering rules](master-spec.md#L77) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| MASTER-05 | [Durable execution system: mandatory before substantial implementation](master-spec.md#L93) | 00–17 | All | IN_PROGRESS | PARTIALLY_VERIFIED | [Tracker](progress.md), matrix, [agent instructions](../../AGENTS.md); other workstream docs pending |
| MASTER-06 | [Single master implementation sequence (governing roadmap)](master-spec.md#L120) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| MASTER-07 | [Shared integration contract and examples (applies to all new capabilities)](master-spec.md#L196) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| MASTER-08 | [Read and execute the full detailed requirements](master-spec.md#L215) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-01.02 | [Preserve everything that currently works](master-spec.md#L325) | 00 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-01.03 | [Protect existing user data](master-spec.md#L354) | 00 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-02.04 | [Thoroughly inspect the existing repository](master-spec.md#L402) | 00 | All | IN_PROGRESS | AUDITED | [Migration inventories](../migration/feature-inventory.md) and [baseline](../migration/parity-baseline.md) |
| ARCH-02.05 | [Create a complete feature inventory](master-spec.md#L455) | 00 | All | IN_PROGRESS | AUDITED | [Feature inventory](../migration/feature-inventory.md); remaining entry points and interactions still under audit |
| EDU-A.02 | [Initial repository investigation](master-spec.md#L513) | 00 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-A.03 | [Features that exist but are disconnected from other systems.](master-spec.md#L554) | 00 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-B.04 | [Build capabilities, not isolated tools](master-spec.md#L615) | 09 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-B.05 | [Three access modes](master-spec.md#L634) | 09 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-B.06 | [The central learning cycle](master-spec.md#L659) | 09 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-C.07 | [Architecture and maintainability](master-spec.md#L685) | 00, 09 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-C.08 | [Shared services](master-spec.md#L733) | 00, 09 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-C.09 | [Student profile and shared educational data](master-spec.md#L758) | 00, 09 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-C.10 | [Curriculum and examination versioning](master-spec.md#L780) | 00, 09 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-03.06 | [Adopt a modern, appropriate frontend stack](master-spec.md#L812) | 01 | All | IN_PROGRESS | PARTIALLY_VERIFIED | Preview foundation verified in ARCH-03.06.01. Legacy parity and typed domain services remain in their migration phases |
| ARCH-04.07 | [Establish a modular, feature-oriented architecture](master-spec.md#L946) | 01 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-04.08 | [Feature module structure](master-spec.md#L1056) | 01 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-05.09 | [Separate presentation from business logic](master-spec.md#L1102) | 01–02 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-05.10 | [Establish clear module boundaries](master-spec.md#L1151) | 01–02 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-05.11 | [Replace uncontrolled global state](master-spec.md#L1165) | 01–02 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-05.12 | [Establish predictable persistence and synchronisation](master-spec.md#L1188) | 01–03 | All | IN_PROGRESS | PARTIALLY_VERIFIED | ARCH-05.12.01–13 cover compatibility reads, guarded writes, offline identity, guest deck append, recovery exports and staged cross-device writes. Offline write reconciliation and release parity are due |
| ARCH-06.13 | [Establish reusable interface components](master-spec.md#L1228) | 01–03 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-06.14 | [Replace manual HTML rendering](master-spec.md#L1265) | 01–03 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-06.15 | [Handle component lifecycle correctly](master-spec.md#L1280) | 01–03 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-07.16 | [Flashcards](master-spec.md#L1305) | 02–03 | All | IN_PROGRESS | PARTIALLY_VERIFIED | ARCH-07.16.01–10 cover typed reads, recovery, sectioned study and staged private text editing. Structured editing, specialised media and release parity are due |
| ARCH-07.17 | [Spaced repetition and Smart Test](master-spec.md#L1385) | 02–03 | All | IN_PROGRESS | PARTIALLY_VERIFIED | ARCH-07.17.01–07 cover legacy scheduling, guarded saves, saved session inspection and staged persistent tests. Full generation, AI marking and player parity remain open |
| ARCH-07.18 | [Study planner and timetable](master-spec.md#L1421) | 02–03 | All | IN_PROGRESS | PARTIALLY_VERIFIED | ARCH-07.18.01–05 verify local and staging edits, dated and weekly views, the overview and personal exam calendar. Remaining planner parity and release are due |
| ARCH-07.19 | [Sparky AI assistant](master-spec.md#L1447) | 02–03 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-07.20 | [Exam papers and marking schemes](master-spec.md#L1482) | 02–03 | All | IN_PROGRESS | PARTIALLY_VERIFIED | Native React paper catalogue, search/filter, PDF viewer and explicit marking scheme selection verified in workflow 48093397818. Answers, annotations, question finder, mock builder, recent papers and exact legacy parity remain open. Preview-only recents and legacy-format answer import/edit/export added, CI pending. Full PDF overlay and hosted persistence remain open. |
| ARCH-07.21 | [Course specifications](master-spec.md#L1506) | 02–03 | All | IN_PROGRESS | PARTIALLY_VERIFIED | React Classes includes the original 41-document catalogue with source links and subject mapping; workflow 48096704148. Cached analysis, import/AI, outcome mastery and flashcard integration remain open. |
| ARCH-07.22 | [Insights and analytics](master-spec.md#L1524) | 02–03 | All | IN_PROGRESS | PARTIALLY_VERIFIED | Typed legacy result and study-time projections, shared charts and filtered Insights preview verified in workflow 48094539160. Complete historical metrics and course coverage remain open. |
| ARCH-07.23 | [Community features](master-spec.md#L1544) | 02–03 | All | IN_PROGRESS | PARTIALLY_VERIFIED | ARCH-07.23.01 verifies hosted Community compatibility and read-only recovery. Card restoration and live feature migration remain open |
| ARCH-07.24 | [Wordbanks and other educational features](master-spec.md#L1561) | 02–03 | All | IN_PROGRESS | PARTIALLY_VERIFIED | Read-only vocabulary, verbs, synonyms and note records, staging class-topic commands, LC formula book and CAO shortlist implemented; workflows 48096704148 and 48096992436. Manual vocabulary, verb and synonym editing via staging writer and local recall added; CI pending. Hosted verification, deletion, learned tenses, note editing, imports and AI remain open. |
| ARCH-07.25 | [Public calculators and study tools](master-spec.md#L1576) | 02–03 | All | IN_PROGRESS | PARTIALLY_VERIFIED | 17 native preview tool routes, shared navigation and catalogue verified through workflow 48097331213. Remaining original tools and production URL/SEO parity are due. |
| ARCH-07.26 | [Authentication, settings and onboarding](master-spec.md#L1591) | 02–03 | All | IN_PROGRESS | PARTIALLY_VERIFIED | Direct React workspace routes use the existing guarded staging account and restore its selected view after explicit opening; workflow 48097331213. Production login, OAuth callbacks, settings, onboarding and installed PWA parity remain open. |
| ARCH-07.27 | [Remaining functionality](master-spec.md#L1611) | 02–03 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-08.28 | [Preserve the existing mobile application](master-spec.md#L1628) | 04 | All | IN_PROGRESS | PARTIALLY_VERIFIED | Guest deck review tracked in ARCH-08.28.01. Installed-device, signed-in, audio and sync coverage pending |
| ARCH-08.29 | [Service worker and offline behaviour](master-spec.md#L1648) | 04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-09.30 | [Preserve the existing visual appearance](master-spec.md#L1673) | 03–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-09.31 | [Extract shared styling](master-spec.md#L1701) | 03–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-10.32 | [Preserve search engine visibility](master-spec.md#L1720) | 01, 04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-10.33 | [Public page rendering strategy](master-spec.md#L1741) | 01, 04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-10.34 | [Preserve URL compatibility](master-spec.md#L1753) | 01, 04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-14.46 | [Use an incremental migration approach](master-spec.md#L1775) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-14.47 | [Phase 1 — Audit and migration baseline](master-spec.md#L1791) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-14.48 | [Phase 2 — Establish the new application foundation](master-spec.md#L1805) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-14.49 | [Phase 3 — Extract shared logic and services](master-spec.md#L1820) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-14.50 | [Phase 4 — Establish reusable React infrastructure](master-spec.md#L1835) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-14.51 | [Phase 5 — Migrate lower-risk features](master-spec.md#L1848) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-14.52 | [Phase 6 — Migrate complex features](master-spec.md#L1858) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-14.53 | [Phase 7 — Mobile, PWA and public routes](master-spec.md#L1880) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-14.54 | [Phase 8 — Full application verification](master-spec.md#L1892) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-14.55 | [Phase 9 — Controlled production preparation](master-spec.md#L1908) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-14.56 | [Phase 10 — Legacy cleanup](master-spec.md#L1921) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-17.62 | [Design for future development](master-spec.md#L1938) | 01–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-17.63 | [Avoid overengineering](master-spec.md#L1946) | 01–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-19.65 | [Keep this project focused](master-spec.md#L1966) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| UI-A.03 | [Establish shared design tokens](master-spec.md#L1992) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Shared token inheritance, responsive shell and 226 native-compatible shared control instances across 26 screens. Static regression checks feature TSX for raw controls; workflows 48093397818 and 48096704148 passed. Full visual approval, higher-level component coverage and all legacy screens remain open. |
| UI-B.04 | [General component architecture](master-spec.md#L2115) | 05–07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Shared controls adopted by React calculators. The remaining families are exercised through the gated catalogue |
| UI-01 | [Buttons and action controls](master-spec.md#L2136) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-02 | [Text inputs and text areas](master-spec.md#L2154) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-03 | [Search fields and searchable selectors](master-spec.md#L2170) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-04 | [Dropdown menus and select controls](master-spec.md#L2183) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Searchable grouped multi-select with selected chips and caps; browser interaction checks added, CI pending. Floating positioned menus remain open |
| UI-05 | [Segmented controls and tabs](master-spec.md#L2198) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Compact segments, vertical and RTL-aware tabs; browser keyboard checks added, CI pending |
| UI-06 | [Sliders and range controls](master-spec.md#L2211) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Paired bounded range inputs with shared range indicator; keyboard checks added, CI pending. Single-track dual-thumb and nonlinear scales remain open |
| UI-07 | [Checkboxes, radio buttons and switches](master-spec.md#L2225) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-08 | [Date and time pickers](master-spec.md#L2236) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-09 | [Colour pickers and visual customisation controls](master-spec.md#L2250) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-10 | [Popovers, tooltips and contextual menus](master-spec.md#L2261) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-11 | [Cards and containers](master-spec.md#L2275) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-12 | [Responsive grids and flexible layouts](master-spec.md#L2289) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-13 | [Accordions and expandable panels](master-spec.md#L2303) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-14 | [Carousels and media galleries](master-spec.md#L2313) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-15 | [Dialogs, modals and drawers](master-spec.md#L2327) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-16 | [Navigation and breadcrumbs](master-spec.md#L2343) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-17 | [Notifications, banners and status messages](master-spec.md#L2356) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-18 | [Loading states, empty states and error states](master-spec.md#L2370) | 05 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-19 | [Line and area charts](master-spec.md#L2386) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Added optional target/reference lines and accessible exact-observation inspection preserving missing values. Time/categorical axes and zoom remain open; Source commit 18d69ef passed workflow 47870274270 |
| UI-20 | [Bar and column charts](master-spec.md#L2401) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Added grouped and horizontal variants plus interactive legend with fixed domain and percentage denominator; Source commit 18d69ef passed workflow 47870274270. Sorting and remaining variants open |
| UI-21 | [Pie and doughnut charts](master-spec.md#L2413) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-22 | [Scatter plots and bubble charts](master-spec.md#L2425) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-23 | [Heatmaps and activity calendars](master-spec.md#L2438) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-24 | [Radar charts](master-spec.md#L2449) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-25 | [Treemaps and hierarchical data visualisations](master-spec.md#L2459) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-26 | [Sankey and flow visualisations](master-spec.md#L2469) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-27 | [Progress indicators and numerical metrics](master-spec.md#L2479) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-28 | [Interactive data tables and spreadsheets](master-spec.md#L2493) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-29 | [Statistical and distribution charts](master-spec.md#L2510) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-30 | [Flowcharts and decision trees](master-spec.md#L2525) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-31 | [Mind maps and concept maps](master-spec.md#L2539) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-32 | [Timelines and sequence visualisations](master-spec.md#L2551) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-33 | [Node editors and network diagrams](master-spec.md#L2562) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-34 | [Gantt charts and project roadmaps](master-spec.md#L2576) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-35 | [Interactive calendars and timetables](master-spec.md#L2588) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-36 | [Kanban boards and task organisers](master-spec.md#L2605) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-37 | [Decision matrices and comparison tools](master-spec.md#L2618) | 06 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-38 | [Interactive mathematical graph plotter](master-spec.md#L2633) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-39 | [Interactive geometry and trigonometry](master-spec.md#L2652) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-40 | [Physics simulation engine](master-spec.md#L2669) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-41 | [Electrical circuits and digital logic](master-spec.md#L2697) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-42 | [Interactive economic models](master-spec.md#L2718) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-43 | [Probability and statistical experiments](master-spec.md#L2739) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-44 | [Interactive 3D models](master-spec.md#L2760) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-45 | [Whiteboards, drawing and diagram annotation](master-spec.md#L2784) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-46 | [Animation and algorithm visualisation engine](master-spec.md#L2804) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-47 | [Interactive flashcards](master-spec.md#L2828) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-48 | [Interactive quizzes and answer checking](master-spec.md#L2849) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-49 | [Mathematical notation and rich educational content](master-spec.md#L2869) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-50 | [Interactive learning experience composer](master-spec.md#L2888) | 07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Gated demo under UI-D.06 |
| UI-C.05 | [Use established libraries where appropriate](master-spec.md#L2920) | 05–07 | By use | NOT_STARTED | NOT_STARTED | — |
| UI-D.06 | [Build a comprehensive developer component catalogue](master-spec.md#L2945) | 05–07 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | `test:design` mounts families UI-01–50 in both brands and themes at three widths. Full variants, combined examples and visual acceptance remain open |
| EDU-D.11 | [Overall design requirements](master-spec.md#L3016) | 05, 09, 16 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-D.12 | [Reusable interactive elements](master-spec.md#L3035) | 05, 09, 16 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-D.13 | [Navigation and feature organisation](master-spec.md#L3073) | 05, 09, 16 | All | NOT_STARTED | NOT_STARTED | — |
| UI-E.07 | [Build a secure structured interactive rendering system](master-spec.md#L3144) | 08 | By use | IN_PROGRESS | PARTIALLY_VERIFIED | Website-authored experience registry only; initial versioned projectile/quadratic/market examples exist. Sparky chat integration excluded by owner. Full registry and binding checks remain open. |
| UI-E.08 | [Advanced custom simulations](master-spec.md#L3292) | 08 | By use | NOT_STARTED | NOT_STARTED | Website-authored declarative simulations only; AI-generated chat/custom code excluded. |
| EDU-S.76 | [Shared AI capability access](master-spec.md#L3325) | 08, 16 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-S.77 | [AI-generated interactive responses](master-spec.md#L3347) | 08, 16 | Web | NOT_APPLICABLE_WITH_REASON | NOT_APPLICABLE_WITH_REASON | Owner removed Sparky-generated interactive chat responses, 2026-12-10. Ordinary chat retained. |
| EDU-S.78 | [AI action permissions](master-spec.md#L3365) | 08, 16 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-S.79 | [AI performance and cost controls](master-spec.md#L3384) | 08, 16 | Web | NOT_STARTED | NOT_STARTED | — |
| UI-F.09 | [Existing application integration plan](master-spec.md#L3404) | 16 | By use | NOT_STARTED | NOT_STARTED | — |
| EDU-J.32 | [Shared assessment results system](master-spec.md#L3493) | 09–10, 12 | Web, Private where user records are involved | NOT_STARTED | NOT_STARTED | — |
| EDU-J.33 | [Leaving Certificate grade boundaries calculator](master-spec.md#L3521) | 09–10, 12 | LC web | NOT_STARTED | NOT_STARTED | — |
| EDU-J.34 | [Marks-needed calculator](master-spec.md#L3537) | 09–10, 12 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-J.35 | [Intelligent result predictor](master-spec.md#L3562) | 09–10, 12 | LC web | NOT_STARTED | NOT_STARTED | — |
| EDU-J.36 | [CAO points calculation improvements](master-spec.md#L3634) | 09–10, 12 | LC web | NOT_STARTED | NOT_STARTED | — |
| EDU-L.40 | [Personalised official examination timetable](master-spec.md#L3651) | 10 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-L.41 | [Examination countdown](master-spec.md#L3689) | 10 | Web | IN_PROGRESS | IMPLEMENTED_UNVERIFIED | Personal-date React preview and read-only planner countdown, Dublin calendar days and optional milestones. Node/browser checks added, CI pending. Official timetable service and public parity remain open |
| EDU-E.14 | [Examination questions by topic](master-spec.md#L3705) | 10–11 | Web | IN_PROGRESS | PARTIALLY_VERIFIED | [Candidate bank and finder checks](progress.md#sec-topic-bank-and-crop-review) · [Inline PDFs, worksheets and practice](progress.md#interactive-question-bank-and-printable-worksheets) · signed-in marking validation and practice tracking pending |
| EDU-E.15 | [Custom examination paper builder](master-spec.md#L3794) | 10–11 | Web | IN_PROGRESS | IMPLEMENTED_UNVERIFIED | Original sample practice set UI using the existing selector; verified question metadata and official/custom-paper assembly remain open; CI pending |
| EDU-E.16 | [Timed examination simulations](master-spec.md#L3822) | 10–11 | Web | IN_PROGRESS | IMPLEMENTED_UNVERIFIED | In-memory sample timed session with pause, expiry preservation, explicit submission, flagging and answer export; durable autosave and account integration remain open; CI pending |
| EDU-E.17 | [Examination time allocation calculator](master-spec.md#L3847) | 10–11 | Web | IN_PROGRESS | IMPLEMENTED_UNVERIFIED | React manual allocator with reading/review reserves, weighted marks and one optional group; official structure service remains open; CI pending |
| EDU-F.18 | [AI examination answer correction](master-spec.md#L3866) | 11, 14 | Web, Private where user records are involved | NOT_STARTED | NOT_STARTED | — |
| EDU-F.19 | [Essay planning and feedback](master-spec.md#L3954) | 11, 14 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-F.20 | [Command-word trainer](master-spec.md#L3975) | 11, 14 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-G.21 | [Personalised syllabus tracker](master-spec.md#L3997) | 09, 12 | Web | IN_PROGRESS | PARTIALLY_VERIFIED | Read-only saved flashcard question schedules and deduplicated recorded evidence projection; no inferred mastery. Verified source 7c46de8 / workflow 48047755453. Official curriculum mapping and mastery aggregation remain open |
| EDU-G.22 | [Diagnostic knowledge tests](master-spec.md#L4059) | 09, 12 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-G.23 | [Examination readiness assessment](master-spec.md#L4089) | 09, 12 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-H.24 | [Today’s recommended study](master-spec.md#L4112) | 10, 12 | Web, Private where user records are involved | IN_PROGRESS | PARTIALLY_VERIFIED | Read-only daily recommendation from actual tasks, estimates, deadlines, free windows, optional exam revision and same-source saved due-question allowances. Verified workflow 48048441880. Mastery, guided sessions and rescheduling remain open. |
| EDU-H.25 | [Guided study sessions](master-spec.md#L4147) | 10, 12 | Web, Private where user records are involved | NOT_STARTED | NOT_STARTED | — |
| EDU-H.26 | [Intelligent study planner improvements](master-spec.md#L4164) | 10, 12 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-H.27 | [Study catch-up planner](master-spec.md#L4183) | 10, 12 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-H.28 | [Printable study timetable generator](master-spec.md#L4204) | 10, 12 | Web | IN_PROGRESS | PARTIALLY_VERIFIED | Public-route preview and planner view using existing dated availability, weekly targets, priorities, fixed activities, breaks, target coverage and print. Verified source b4840c4 / workflow 47936066101. Structured subject/activity controls, print isolation and account-write guard verified in ccae05e. Consent-based account transfer and full parity open |
| EDU-H.29 | [Focus timer and distraction-reduced study mode](master-spec.md#L4220) | 10, 12 | Web | IN_PROGRESS | IMPLEMENTED_UNVERIFIED | Workspace-local focus/break timer with existing timer model, pause/resume and task/subject association. Clock-driven browser tests added, CI pending. Public route and durable history/sound remain open |
| EDU-I.30 | [Automatic examination mistake tracker](master-spec.md#L4240) | 11–12 | Web, Private where user records are involved | NOT_STARTED | NOT_STARTED | — |
| EDU-I.31 | [Study effectiveness insights](master-spec.md#L4299) | 11–12 | Web, Private where user records are involved | NOT_STARTED | NOT_STARTED | — |
| EDU-K.37 | [CAO course eligibility checker](master-spec.md#L4321) | 14 | LC web | NOT_STARTED | NOT_STARTED | — |
| EDU-K.38 | [Subject choice adviser](master-spec.md#L4346) | 14 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-K.39 | [Course and points scenario planner](master-spec.md#L4364) | 14 | LC web, Private where user records are involved | NOT_STARTED | NOT_STARTED | — |
| EDU-M.42 | [Coursework manager](master-spec.md#L4376) | 14 | Web, Private where user records are involved | NOT_STARTED | NOT_STARTED | — |
| EDU-M.43 | [Coursework planning assistance](master-spec.md#L4409) | 14 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-M.44 | [Coursework development log](master-spec.md#L4428) | 14 | Web, Private where user records are involved | NOT_STARTED | NOT_STARTED | — |
| EDU-M.45 | [Coursework deadline calendar](master-spec.md#L4441) | 14 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-M.46 | [Bibliography and referencing generator](master-spec.md#L4450) | 14 | Web | IN_PROGRESS | IMPLEMENTED_UNVERIFIED | React manual Harvard-style reference, six source types, local editable bibliography and export. CI pending. Institutional variants and coursework attachment integration remain open |
| EDU-N.47 | [AI oral examination simulator](master-spec.md#L4474) | 13 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-N.48 | [Sraith Pictiúr practice](master-spec.md#L4522) | 13 | LC web | NOT_STARTED | NOT_STARTED | — |
| EDU-N.49 | [Interactive listening comprehension trainer](master-spec.md#L4540) | 13 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-N.50 | [Listening vocabulary diagnostics](master-spec.md#L4565) | 13 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-N.51 | [Verb conjugation engine](master-spec.md#L4575) | 13 | Web | IN_PROGRESS | IMPLEMENTED_UNVERIFIED | Irish and Spanish React previews reuse the legacy engine with supported-form checks and local accent-sensitive recall. CI pending. Broader linguistic data and account integration remain open |
| EDU-N.52 | [Translation and grammar integration](master-spec.md#L4597) | 13 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-O.53 | [Shared calculation infrastructure](master-spec.md#L4612) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-O.54 | [Interactive graph plotter](master-spec.md#L4632) | 15 | Web | IN_PROGRESS | PARTIALLY_VERIFIED | React multi-function graph preview with per-function domains, zoom/pan, coordinate inspection and existing parser/plotter. Source commit 18d69ef passed workflow 47870274270. Numerical extrema/intersections and account integration remain open |
| EDU-O.55 | [Differentiation calculator](master-spec.md#L4652) | 15 | Web | IN_PROGRESS | IMPLEMENTED_UNVERIFIED | React polynomial preview, power-rule working and tangent evaluation; Node/browser checks added, CI pending. Advanced rules, graph and Maths Helper integration remain open |
| EDU-O.56 | [Integration calculator](master-spec.md#L4674) | 15 | Web | IN_PROGRESS | IMPLEMENTED_UNVERIFIED | React polynomial preview, antiderivatives and signed definite integrals; Node/browser checks added, CI pending. Graph area, other methods and practice integration remain open |
| EDU-O.57 | [Matrix calculator](master-spec.md#L4688) | 15 | Web | IN_PROGRESS | PARTIALLY_VERIFIED | Existing matrix preview now includes scalar multiplication and approximate linear systems, reusing pivoting/multiplication with residual/conditioning guards. Source commit 18d69ef passed workflow 47870274270. Exact arithmetic and wider integration remain open |
| EDU-O.58 | [Probability distribution calculator](master-spec.md#L4703) | 15 | Web | IN_PROGRESS | PARTIALLY_VERIFIED | React binomial, Poisson and normal preview with inclusive binomial intervals, continuous probabilities and standardised density/mass charts. Source commit 18d69ef passed workflow 47870274270. Wider distribution parity remains open |
| EDU-O.59 | [Chemical equation balancer](master-spec.md#L4717) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-O.60 | [Existing calculator improvements](master-spec.md#L4732) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-P.61 | [Shared simulation and diagram infrastructure](master-spec.md#L4757) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-P.62 | [Physics circuit simulator](master-spec.md#L4779) | 15 | Web | IN_PROGRESS | PARTIALLY_VERIFIED | React circuit simulator reuses shared two-resistor model; ideal meter readings, switch, source resistance, reset and prediction practice. Mixed topologies, lamps and evidence integration remain open; Verified source ccae05e / workflow 47943285874 |
| EDU-P.63 | [Ray diagram simulator](master-spec.md#L4805) | 15 | Web | IN_PROGRESS | PARTIALLY_VERIFIED | React thin-lens simulator with converging/diverging lens, shared principal-ray geometry, signed image metrics, infinity case and prediction mode. Wider diagram assessment and evidence integration remain open; Verified source ccae05e / workflow 47943285874 |
| EDU-P.64 | [Physics virtual laboratory](master-spec.md#L4821) | 15 | Web | IN_PROGRESS | PARTIALLY_VERIFIED | Shared Hooke and pendulum experiments, simulated readings with units and resolution, chart, fit, CSV export and interpretation; Verified source 99a2dbc4 / workflow 47943754108. Remaining experiments and curriculum/evidence linkage open |
| EDU-P.65 | [Economics graph generator and simulator](master-spec.md#L4846) | 15 | LC web | IN_PROGRESS | PARTIALLY_VERIFIED | Shared linear-market graph on both preview routes and design family 42, supply/demand shifts, slope variation, tax/subsidy wedge, welfare and elasticity comparison. Verified source ccae05e / workflow 47943285874. Price controls, wider models, drawing assessment and learning integration open |
| EDU-P.66 | [Biology diagram trainer](master-spec.md#L4880) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-P.67 | [Applied Mathematics simulator](master-spec.md#L4904) | 15 | LC web | NOT_STARTED | NOT_STARTED | — |
| EDU-P.68 | [Accounting worksheet generator](master-spec.md#L4928) | 15 | LC web | NOT_STARTED | NOT_STARTED | — |
| EDU-Q.69 | [Music interval trainer](master-spec.md#L4947) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-Q.70 | [Music chord recognition trainer](master-spec.md#L4962) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-Q.71 | [Melody and rhythm dictation](master-spec.md#L4975) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-Q.72 | [Cadence recognition trainer](master-spec.md#L4989) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-Q.73 | [Set-work listening practice](master-spec.md#L4994) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-R.74 | [Shared diagram assessment capability](master-spec.md#L5015) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-R.75 | [Formula identification and application practice](master-spec.md#L5031) | 15 | Web | NOT_STARTED | NOT_STARTED | — |
| EDU-T.80 | [Public-facing tool philosophy](master-spec.md#L5051) | 10, 16 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-T.81 | [Public route inventory](master-spec.md#L5065) | 10, 16 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-T.82 | [Public page SEO](master-spec.md#L5140) | 10, 16 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-T.83 | [StudyLC, StudyJC and hub branding](master-spec.md#L5161) | 10, 16 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-T.84 | [Sitemap and internal linking](master-spec.md#L5179) | 10, 16 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-T.85 | [Public visitor data handover](master-spec.md#L5200) | 10, 16 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-U.86 | [Analytics](master-spec.md#L5220) | 10, 16 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-U.87 | [Feature demand discovery](master-spec.md#L5250) | 10, 16 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-U.88 | [Product success metrics](master-spec.md#L5263) | 10, 16 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-V.89 | [Database investigation and design](master-spec.md#L5281) | 00, 02, 09, 17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-V.90 | [Data integrity](master-spec.md#L5316) | 00, 02, 09, 17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-V.91 | [Security and permissions](master-spec.md#L5337) | 00, 02, 09, 17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-V.92 | [Privacy and young users](master-spec.md#L5353) | 00, 02, 09, 17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-V.93 | [Database migrations](master-spec.md#L5368) | 00, 02, 09, 17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-W.94 | [Performance](master-spec.md#L5384) | 04, 16–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-W.95 | [Mobile and PWA support](master-spec.md#L5401) | 04, 16–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-W.96 | [Error handling](master-spec.md#L5418) | 04, 16–17 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-11.35 | [Preserve and improve security boundaries](master-spec.md#L5437) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-11.36 | [Environment variables](master-spec.md#L5463) | 00–04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-12.37 | [Improve application loading architecture](master-spec.md#L5478) | 00, 04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-12.38 | [Optimise resource usage](master-spec.md#L5492) | 00, 04 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-12.39 | [Establish performance measurements](master-spec.md#L5509) | 00, 04 | All | NOT_STARTED | NOT_STARTED | — |
| UI-G.10 | [Security requirements](master-spec.md#L5528) | 05–08 | By use | NOT_STARTED | NOT_STARTED | — |
| UI-G.11 | [Data protection](master-spec.md#L5555) | 05–08 | By use | NOT_STARTED | NOT_STARTED | — |
| UI-G.12 | [Performance](master-spec.md#L5571) | 05–08 | By use | NOT_STARTED | NOT_STARTED | — |
| UI-G.13 | [Accessibility](master-spec.md#L5590) | 05–08 | By use | NOT_STARTED | NOT_STARTED | — |
| ARCH-13.40 | [Establish automated testing before major migration](master-spec.md#L5614) | 00–04, 17 | All | IN_PROGRESS | PARTIALLY_VERIFIED | [Node regressions and build contracts](../testing.md) |
| ARCH-13.41 | [Unit tests](master-spec.md#L5627) | 00–04, 17 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-13.42 | [Integration tests](master-spec.md#L5646) | 00–04, 17 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-13.43 | [End-to-end tests](master-spec.md#L5659) | 00–04, 17 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-13.44 | [Data integrity regression tests](master-spec.md#L5687) | 00–04, 17 | All | IN_PROGRESS | PARTIALLY_VERIFIED | ARCH-13.44.01–04 verify legacy retention and competing preference writes. ARCH-05.12.06 verifies the isolated offline session. Full offline sync, review history, hosted multi-tab and draft verification remain open |
| ARCH-13.45 | [Build and code quality checks](master-spec.md#L5703) | 00–04, 17 | All | IN_PROGRESS | PARTIALLY_VERIFIED | [Branch workflow](../../.github/workflows/regression-tests.yml) covers Node, strict TypeScript, lint, model and catalogue checks, built variants and Chromium. Release acceptance remains open |
| UI-J.16 | [Required testing](master-spec.md#L5731) | 05–08, 17 | By use | NOT_STARTED | NOT_STARTED | — |
| UI-J.17 | [Acceptance criteria](master-spec.md#L5766) | 05–08, 17 | By use | NOT_STARTED | NOT_STARTED | — |
| EDU-X.97 | [Automated testing](master-spec.md#L5792) | 10–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-X.98 | [Integration testing](master-spec.md#L5814) | 10–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-X.99 | [Regression testing](master-spec.md#L5878) | 10–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-X.100 | [Definition of done](master-spec.md#L5904) | 10–17 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-15.57 | [Work safely with Git](master-spec.md#L5927) | 00, 01, 04, 17 | All | IN_PROGRESS | PARTIALLY_VERIFIED | [Branch and rollback ref](progress.md); production branch unconfirmed |
| ARCH-15.58 | [Vercel deployment](master-spec.md#L5947) | 00, 01, 04, 17 | All | IN_PROGRESS | PARTIALLY_VERIFIED | [Static publish boundary](../adr/0001-static-asset-boundary.md); `tests/site-build.test.mjs` |
| ARCH-15.59 | [Rollback strategy](master-spec.md#L5968) | 00, 01, 04, 17 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-16.60 | [Create comprehensive architecture documentation](master-spec.md#L5983) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-16.61 | [Create or update AGENTS.md](master-spec.md#L6044) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| UI-H.14 | [Create permanent developer documentation](master-spec.md#L6083) | 05–08 | By use | NOT_STARTED | NOT_STARTED | — |
| ARCH-18.64 | [Completion requirements](master-spec.md#L6124) | 04, 17 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-20.66 | [Maintain a persistent migration tracker](master-spec.md#L6203) | 00–17 | All | IN_PROGRESS | PARTIALLY_VERIFIED | [Tracker](progress.md) and matrix |
| ARCH-20.67 | [Handle the project across multiple coding sessions if necessary](master-spec.md#L6232) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| ARCH-20.68 | [Make reasonable engineering decisions independently](master-spec.md#L6246) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| UI-I.15 | [Work in carefully controlled phases](master-spec.md#L6271) | 05–08, 16 | By use | NOT_STARTED | NOT_STARTED | — |
| EDU-Y.101 | [Work in a safe sequence](master-spec.md#L6333) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Y.102 | [Stage 1 — Foundations](master-spec.md#L6347) | 00–17 | All | IN_PROGRESS | PARTIALLY_VERIFIED | [Master-plan comparison](../migration/stage-one-master-comparison.md); [user acceptance](../migration/stage-one-user-acceptance.md); see child criteria below |
| EDU-Y.102.01 | Repository audit | 00–17 | By use | AUDITED | PARTIALLY_VERIFIED | Feature, data, route inventories; three-way reconciliation ledger; final release compatibility review still due; [acceptance checklist](../migration/stage-one-user-acceptance.md) |
| EDU-Y.102.02 | Existing feature inventory | 00–17 | By use | AUDITED | PARTIALLY_VERIFIED | Feature/data/route inventories, legacy and native test baselines; semantic parity acceptance remains; [acceptance checklist](../migration/stage-one-user-acceptance.md) |
| EDU-Y.102.03 | Shared data models | 00–17 | By use | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | Typed saved-state codecs, subject-profile.ts, planner-model.ts; synthetic browser edit/preservation and hosted persistence still due; [acceptance checklist](../migration/stage-one-user-acceptance.md) |
| EDU-Y.102.04 | Curriculum versioning | 00–17 | By use | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | curriculum-cohorts.ts, curriculum-cohorts.test.mjs, CurriculumSummary.tsx; reviewed cohort/component records, unknown source coverage not fabricated; [acceptance checklist](../migration/stage-one-user-acceptance.md) |
| EDU-Y.102.05 | Assessment result infrastructure | 00–17 | By use | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | Shared result codec and fractional boundaries at 498c4e4, subject level and cohort selection; real saved-result acceptance; [acceptance checklist](../migration/stage-one-user-acceptance.md) |
| EDU-Y.102.06 | Shared service interfaces | 00–17 | By use | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | Typed owner/revision-guarded data and planner commands; verify hosted backend behavior; [acceptance checklist](../migration/stage-one-user-acceptance.md) |
| EDU-Y.102.07 | Existing design system integration | 00–17 | By use | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | Shared controls, both-brand design/playground checks; real-device accessibility acceptance; [acceptance checklist](../migration/stage-one-user-acceptance.md) |
| EDU-Y.102.08 | Public routing investigation | 00–17 | By use | AUDITED | PARTIALLY_VERIFIED | Route inventory and direct clean-path/canonical fixtures; actual deployed target and redirect verification; [acceptance checklist](../migration/stage-one-user-acceptance.md) |
| EDU-Y.102.09 | Data protection improvements | 00–17 | By use | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | Owner fencing, CAS recovery, staging SQL checks, reviewed release-only grant SQL; real auth tests and approved preflight; [acceptance checklist](../migration/stage-one-user-acceptance.md) |
| EDU-Y.102.10 | Testing infrastructure | 00–17 | By use | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | Six-job CI, Node/legacy/React/browser worker suites; hosted and physical-device acceptance remains; [acceptance checklist](../migration/stage-one-user-acceptance.md) |
| EDU-Y.103 | [Stage 2 — High-value public and integrated tools](master-spec.md#L6360) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Y.104 | [Stage 3 — Examination practice infrastructure](master-spec.md#L6375) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Y.105 | [Stage 4 — Intelligent personalised learning](master-spec.md#L6389) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Y.106 | [Stage 5 — Language learning](master-spec.md#L6401) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Y.107 | [Stage 6 — Coursework and future planning](master-spec.md#L6411) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Y.108 | [Stage 7 — Interactive educational tools](master-spec.md#L6423) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Y.109 | [Stage 8 — Final integration and refinement](master-spec.md#L6446) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Y.110 | [Git and deployment approach](master-spec.md#L6461) | 00–17 | All | NOT_STARTED | NOT_STARTED | — |
| UI-K.18 | [Deliver the following](master-spec.md#L6476) | 17 | By use | NOT_STARTED | NOT_STARTED | — |
| UI-K.19 | [Git and deployment requirements](master-spec.md#L6495) | 17 | By use | NOT_STARTED | NOT_STARTED | — |
| UI-K.20 | [Final report](master-spec.md#L6505) | 17 | By use | NOT_STARTED | NOT_STARTED | — |
| UI-K.21 | [Overall development philosophy](master-spec.md#L6522) | 17 | By use | NOT_STARTED | NOT_STARTED | — |
| ARCH-21.69 | [Report the completed work comprehensively](master-spec.md#L6539) | 17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Z.111 | [Final integration principles](master-spec.md#L6624) | 17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Z.112 | [Example of the intended student experience](master-spec.md#L6646) | 17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Z.113 | [Final reporting](master-spec.md#L6667) | 17 | All | NOT_STARTED | NOT_STARTED | — |
| EDU-Z.114 | [Final instruction](master-spec.md#L6686) | 17 | All | NOT_STARTED | NOT_STARTED | — |
| MASTER-RELEASE | [Final master acceptance gate and handover](master-spec.md#L6698) | 17 | All | NOT_STARTED | NOT_STARTED | — |
