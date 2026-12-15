# StudyLC Next progress

Current integration branch `chatgpt/react-hosted-staging` (original planning branch `codex/studylc-next`). Legacy rollback reference `2d0b1f5812725cf24d303b697c1952b01d6cceec`. The [master specification](master-spec.md) governs feature scope, dependencies and release approval. Its source is commit `ded2eb4ec7215ea14c592328fbbb81aaeffe2358`, blob `0621ccc937c2393170b0f95b3ad25ed45b8cf35a`. The [requirements matrix](requirements-matrix.md) tracks acceptance evidence. Priority governs scheduling, and independent work can proceed while an external gate is pending.

| Priority | Remaining work |
| --- | --- |
| P0 · Critical functionality, security and data integrity | Finish Phase 02 hosted auth, account isolation, recovery and synchronisation verification. Verify production-equivalent routing, worker handoff, installed PWA operation, rollback and release gates before replacing legacy entry points or taking write ownership. |
| P1 · Core functionality and migration | Continue Phase 03 in integrated slices across LC, JC, both flashcard PWAs and the hub. Prioritise flashcards, Smart Test, dashboard, timetable and planner, auth and settings, then remaining audited tools and parity. Start public and file-backed flows while hosted controls are pending. |
| P2 · New features and enhancements | Deliver the required design system and component playground, website-authored StudyLC Interactive, ordinary Sparky services, shared platform data, exam and marking tools, personalisation, languages, coursework, planning, subject tools and wider adoption in dependency order. Requirements and acceptance criteria remain in the matrix. |
| P3 · Optional refinements and non-critical edge cases | Batch presentation polish and rare cases that have a safe fallback. Extend backup inspection for unusually large exports and unusual shared-set pagination formats as evidence warrants. Track must-have parity under P0–P2. |

## Completed milestones

- **Phase 00 baseline.** Static asset boundary, homepage metadata, guarded legacy storage/drafts and mobile swipe, local PWA scopes and cache updates. [Migration inventories and baselines](../migration/parity-baseline.md) retain the evidence. Hosted preview and installed-device verification carry to the parity gate.
- **Phase 01 foundation.** Isolated React, strict TypeScript and Vite entry points for LC, JC, both mobile variants and hub. Three builds and local route smoke tests verified. Preview configuration and CI are available on the branch.
- **Phase 02 local safety.** Typed compatibility readers, verified identity, cross-tab and offline/reconnect handling, CAS writes, guest import, structured draft and review inspection, and guarded private deck recovery from reviewed backups. Existing legacy sessions and IDs are preserved. Matrix checkpoint rows link earlier implementation and tests. The legacy app owns production writes.
- **Phase 03 in progress.** LC and JC web and mobile previews open a single Settings backup for sectioned flashcards, card-type tests, saved question practice, weekly timetable and task planning. The matrix calculator uses the legacy maths module at `/tools/matrix-calculator` in both branded previews. The hub chooser is included in browser verification.

## Earlier checkpoint 2026-12-07

- Commit `04db7fc` recovered the interrupted owner-scoped Community and older shared-set inspection and export. Comparison treats same-ID prompt edits as conflicts and honours tombstoned title matches and incomplete destinations. Shared-copy recovery is read-only.
- Guarded writes reject missing payloads with leftover sync metadata and reject device/cloud content mismatches even at the same revision. The isolated recovery view can compare and export a verified account's device copy with unmarked same-revision changes.
- Exam-marking edits in `study-prep/routes.js`, `supabase/config.toml`, `exam-archive/`, `scripts/index-exam-questions.mjs`, `supabase/functions/exam-marking/` and migration `0025` predate this checkpoint and are separate.

## Integrated study workspace

- The flashcard player can flip and test a whole deck, section or subsection. It renders lists, timelines, info cards and saved drawings, uses legacy list scoring and lets students retry missed cards.
- Saved study sessions reopen their original queue, current question, pending answer and retry queue. The workspace practises backed-up questions with local multiple-choice and timeline checks or manual comparison against the saved model answer. It keeps existing saved results and leaves account history and scheduling untouched.
- The same backup exposes regular weekly timetable slots with overnight carry-over, a filterable task list, and today's study blocks from the existing study-plan logic. Opening or clearing a backup affects every view together. Commit `cb5fb2d` records this checkpoint.

## Dated planner and local repository checkpoint 2026-12-07

- The same typed planner views and commands serve the local browser repository and opened backups. The verified-account reader uses the existing session projection and withholds private data on account changes. Hosted account writes remain gated.
- The dated calendar respects weekly recurrence, term dates, holidays, school days off, skipped dates, supervised study and overnight spans. Local users can edit events, tasks, subjects and preferences, check deadline cushions and schedule suggested study blocks. Local writes use a brand-scoped IndexedDB record and atomic compare-and-swap. An explicit import can seed an empty planner with the backup's planner records and original IDs.
- The exam calendar supports personal sittings and iCalendar export. Both branded previews serve the graph plotter at `/tools/graph-plotter`, using the existing expression parser and plotting code.

### Verification

- `node --test tests/{planner-workspace,preview-study-backup}.test.mjs` passed 9/9, including legacy recurrence parity, planner write guards, import fidelity and deadline calculations. `npm run typecheck`, `npm run lint` and `git diff --check` passed.
- `npm test` passed 138/139 in the working tree, with the pre-existing catalogue failure at `tests/study-prep.test.mjs:81`. It passed 139/139 in a disposable copy using `git show cb5fb2d:study-prep/routes.js` for the unrelated route file.
- `SITE_VARIANT=lc npm run build`, `SITE_VARIANT=jc npm run build` and `SITE_VARIANT=hub npm run build` passed.
- `npm run test:preview` and `npm run test:drafts` passed with `STUDY_CHROME_BIN` set to the installed Playwright Chromium headless shell (revision 1255). Coverage includes native IndexedDB across reload and tabs, backup import into empty storage, scheduling a study block, Dublin exam export, both graphs, hub and existing account boundaries.
- `STUDY_PGLITE_MODULE=/private/tmp/studylc-feature-db-check/node_modules/@electric-sql/pglite/dist/index.js node --test tests/integration/study-state-cas.test.mjs` passed. The earlier `node tests/browser/staging-auth.mjs` attempt stopped before launch because isolated staging configuration was absent.

## Hosted staging checkpoint 2026-12-07

- Applied the 25 working-tree migrations through `0025` in filename order to the empty staging project `qsvttqhjbrxoqynwvqwt`. Supabase records baseline `20261207123213` and Community migration `20261207123320`. The baseline groups duplicate local prefixes `0010` and `0014` without renaming them. The 25 files include the existing uncommitted exam-marking schema. Verified 23 public tables with RLS and the two scheduled history jobs.
- Used two disposable staging accounts to run `node tests/browser/staging-auth.mjs`, `node tests/integration/staging-rest.mjs` and `node tests/browser/staging-preview.mjs`. Real SDK checks cover auth propagation, both directions of account isolation, stale revisions, history, sharing rules, and the built planner/recovery views. The built preview uses an opt-in staging key, a brand-specific auth slot and the same verified account repositories as the fixtures.
- `npm run typecheck`, `npm run lint`, `git diff --check`, the three `SITE_VARIANT` static builds, `npm run test:preview`, `npm run test:drafts` and the local PostgreSQL integration test passed. `npm test` passed 138/139 in the active checkout and 139/139 in a disposable copy using `git show 96cc06b:study-prep/routes.js`.

## Guarded account writes checkpoint 2026-12-07

- The staging planner, private text-card editor and saved-test player share one writer. Each command consumes one verified loaded revision through the existing CAS RPC. A conflict or missing receipt requires review of the cloud copy. The writer preserves other domains and publishes only the confirmed snapshot for the current identity.
- Existing staging accounts can create and rename private decks and add or edit text cards. Saved tests keep question-bank identities and use the legacy review scheduler and history for scores. Text answers and timeline order can be saved before pausing. Completed tests retain a summary. Peer devices detect a different revision on focus or periodic checking, then apply it after the user refreshes.
- The planner overview links today's agenda, open deadlines and upcoming exams to the existing planner views. The local and staging repositories use the same overview.
- `node tests/browser/staging-preview.mjs --write` passed on `qsvttqhjbrxoqynwvqwt` with two disposable accounts and independent browser contexts. It verifies conflicting writes, a response dropped after a real commit, private deck and card edits, and resumed answers and results across devices. The standard preview and recovery Chromium suites, all three static builds, type checking, lint and local PostgreSQL passed. `node --test tests/{account-study-writer,planner-workspace,study-session,review-checkpoint,legacy-review-sessions}.test.mjs` passed 32/32. `npm test` passed 142/143 in the working tree and 143/143 in a disposable copy using `git show ee3d662:study-prep/routes.js`.

## Structured flashcard checkpoint 2026-12-07

- The staging editor supports deck sections and subsections, card placement and ordering, text, lists, timelines, notes, drawings and both legacy music formats. Private MP3 extracts use the existing owner-only bucket and keep trim bounds with the card.
- A previously verified account can save private deck edits in IndexedDB during an outage and explicitly sync on reconnect. Unrelated cloud writes survive reconciliation. A competing edit to the same deck keeps both copies and offers a device download. Cold offline account access, offline planner/testing writes and complete drawing parity remain open.
- `node tests/browser/staging-preview.mjs --write` passed against isolated staging with disposable accounts. It covered sectioned list and drawing saves, private MP3 upload and trim playback, reconnection after an unrelated cloud write, and a competing same-deck save. No schema change was needed.

## Integrated React preview

- Imported the UI and subject-model contribution directories from `chatgpt/subject-models` at `d9d84c0`. Shared controls live in `preview/src/ui`. The contributed demos and models live in the opt-in `preview/design-system` entry. The app keeps its existing calculator, study, planning and account owners. The experimental lesson registry and practice/planning models have no account writers.
- Run `SITE_VARIANT=lc npm run dev -- --port 4173` and open [StudyLC UI](http://127.0.0.1:4173/design-system/). For StudyJC add `SITE_VARIANT=jc npm run dev -- --port 4174 --bypass-lock` and open [StudyJC UI](http://127.0.0.1:4174/design-system/). The playground is excluded from normal builds. Set `STUDY_DESIGN_PREVIEW=1` for an explicit LC or JC preview build.
- All 50 families have browsable, interactive examples with scoped theme and sizing controls, mobile selection and token JSON import/export. KaTeX and MathLive use bundled assets. Browser coverage verifies representative interactions and layout, with family variants and accessibility acceptance tracked as partial. No global styling was applied.
- Matrix and graph use shared controls. The probability distribution calculator and chemical equation balancer now run in React at their existing tool paths, using `study-prep/math.js`. Remaining public features retain the existing legacy routes and application.
- `npm run test:design` passed 1,301 model assertions, TypeScript catalogue checks and all 50 demos in Chromium on both brands, two themes and 390/768/1200px viewports. Browser checks cover touch, keyboard, reduced motion styles, dirty dialog focus, token import/export and the math editor's blocked-command fallback.
- `npm run typecheck`, `npm run lint`, `npm run test:preview`, `npm run test:drafts`, the three static builds, legacy Chromium and service-worker checks, and the PGlite CAS test passed. Disposable staging passed `staging-auth.mjs`, `staging-rest.mjs` and `staging-preview.mjs --write`. `npm test` passed 147/147 from the staged tree export and 146/147 in the active checkout with the tracked exam catalogue failure.

## GitHub development handover

- Start with [development contracts](../CHATGPT-DEVELOPMENT.md) and the [prioritised independent backlog](chatgpt-backlog.md). Both use the committed React architecture and synthetic fixtures. The unfinished exam archive, indexer and marking schema/function are separate local work.
- The catalogue failure came from the local `study-prep/routes.js` experiment. Stash `5d9b7c9` preserves its exact patch under “Local exam catalogue experiment before ChatGPT handover”. The checkout and GitHub baseline use the verified catalogue. `npm test` passed 147/147 in the checkout.
- GitHub passed [Regression checks for the integrated preview](https://github.com/h-mcv/Study_Website/actions/runs/47854729582). The handover workflow names the model, TypeScript, lint, compatibility build, browser and design checks. Development branch pushes also package both guest-only design builds. [Deployment](../deployment.md#react-preview-configuration) records the Vercel setup and verification steps.

## Blockers and next work

- **Release P0.** Hosted Supabase staging evidence is available above. Hosted Vercel routing, an installed-device upgrade and rollback remain due before cutover. The standalone legacy-write revocation and edge-function deployment are outside the staging schema baseline.
- **Deferred Phase 02.** Shared-copy writes need reviewed provenance and safe deletion semantics. Older shared sets omit stable card IDs. Linked history/media recovery, offline planner/testing writes and full diagram interaction remain in their corresponding parity work. Existing viewers/downloads and the legacy player are available for those sources.
- **Next independent P1.** Start with [calculator parity, component variants, planner or exam practice](chatgpt-backlog.md). Empty-account onboarding, photo/AI import, draft-media cleanup and full adaptive tests remain open.
- **Design acceptance.** Review the actual playground appearance before app-wide adoption. The unapproved variants, full assistive technology coverage and on-device behaviour remain open in UI-A–D.
- **Release housekeeping.** Reconcile duplicate migration versions `0010` and `0014` before a shared CLI migration workflow. Preserve the catalogue and its route regression when revisiting the separate exam-marking work.

## Independent GitHub milestone — polynomial calculus preview

- ARCH-07.25 / EDU-O.55–56: added differentiation and integration routes in the React preview using the shared polynomial engine, with steps, tangent evaluation and signed definite integrals. Both branded previews have direct routes; hub remains excluded. No production routing or persistence changed.
- Added targeted Node and browser cases; CI verification pending at commit creation. Advanced symbolic differentiation/integration, graph comparison and public parity remain open. Next dependency-ready work: inspect branch CI, then extend the calculator or move to the next independent backlog slice.

## Independent UI selection controls

- UI-04–06: shared searchable inline multi-selector (grouped/disabled options, selection cap and removable chips), compact segments, vertical/RTL-aware tabs and paired range endpoints. Existing controls and theme owner retained. Playground examples and keyboard/touch browser assertions added. Verification pending CI; floating menus, unified dual-thumb track and remaining variants stay open. No account writes or global styling change.

## Independent planner focus timer

- EDU-H.29 / ARCH-07.18: integrated the existing deterministic timer into the planner with configurable focus/break intervals, pause/resume, reset, optional subject/task association and minimal display. Uses monotonic elapsed time, stays mounted across views, records no account or mastery data. Reload/close resets the local session by design. Added both-brand clock-driven browser coverage; CI pending. Public timer route, durable scoped history and opt-in sound remain open.

## Independent examination countdown preview

- EDU-L.41: added a personal-date countdown tool and next-exam indicator in the planner overview. Reuses Ireland calendar-date helpers and existing personal exam projection, with optional revision milestones. Node and both-brand direct-route tests added; CI pending. No official dates invented, no account changes. Official timetable service and public parity remain open.

## Independent examination practice preview

- EDU-E.15–17: added a manual exam-time allocator (one optional-choice group, reading/review reserves and per-question weighting) and an explicitly original sample practice flow using the existing selection, time allocation and session models. Supports pause/resume, expiry preserving answers, explicit submission, flags, per-question timing and answer export. Both-brand browser cases added; CI pending. No official paper extraction, saved account attempts, grading or mastery updates. Durable autosave, verified metadata, full examination structures and production routing remain open.

## Independent language conjugation preview

- EDU-N.51 / ARCH-07.24: migrated Irish and Spanish conjugators to existing React tool slugs. Reuses existing verified-table/regular-pattern engine with bounded lookup, explicit confirmation for unknown future stems, accent-sensitive recall and unsupported-form fallback. Node and both-brand browser checks added; CI pending. Irish person-specific forms, wider languages, comprehensive validation and vocabulary/account integration remain open.

## Combined independent verification preview

- This branch combines the bounded changes from draft PRs #65–70 without merging any of them into the Codex baseline. The route registries, preview browser checks and requirements matrix have been reconciled. Use either this combined review branch or the individual changes, not both. Combined CI pending; no public cutover, production deployment or database changes.

- Combined six-slice commit `2468467` passed PR workflow [47867151087](https://github.com/h-mcv/Study_Website/actions/runs/47867151087): Node/legacy builds, TypeScript, lint, model checks, Chromium previews, draft safety and design-system checks. The first combined run exposed an ambiguous browser locator (fixed). The independent selection run also encountered a transient offline reconnect fixture failure; a subsequent PR run passed without weakening that check.

## Independent referencing preview

- EDU-M.46: added a manual Harvard-style reference and bibliography preview for six source types, with explicit missing-field handling, editable local entries, in-text citations, sorting, copying and text export. Uses the legacy book/website formatting direction; institutional variants and coursework attachment integration remain open. No metadata lookup or account writes. Node and both-brand browser tests added; CI pending.

- Included PR #72 in combined review branch #71; do not merge overlapping individual PRs as well. Combined re-verification pending.

## Graph and probability preview expansion

- Baseline combined commit `966730c` passed both push and PR workflows [47867986926](https://github.com/h-mcv/Study_Website/actions/runs/47867986926) and [47868015836](https://github.com/h-mcv/Study_Website/actions/runs/47868015836), including browser checks and preview artifacts.
- EDU-O.54/58: expanded the existing React graph and probability tools. Reused the safe expression parser, plotter and verified distribution models. Up to three functions, domain bounds, zoom/pan, numerical inspection; normal intervals/tails, inclusive binomial ranges, grouped probability masses and standardised density chart. Node and both-brand browser assertions added; CI pending. No new public routes, storage or global styling. Advanced graph analysis and full parity remain open.

## Shared chart variants

- UI-19–20: optional reference lines and exact-observation inspection, grouped/horizontal bars and visibility toggles with stable scale and percentage denominators. Existing default chart APIs and missing-data semantics preserved. Playground examples and both-brand keyboard/touch tests added, CI pending. No global styling or data persistence changes. Further chart variants remain open.

## Matrix operation parity

- EDU-O.57: added scalar multiplication and small numerical systems A × X = B, including multiple right-hand sides, through the existing matrix engine. Rejects singular/ill-conditioned systems and excessive residuals; not exact symbolic arithmetic. Node and both-brand browser cases added. CI pending; no public routing or student-data changes.

## Verified mathematics and chart checkpoint

- Source commit `18d69ef` passed the complete [GitHub workflow 47870274270](https://github.com/h-mcv/Study_Website/actions/runs/47870274270): Node regressions, all legacy build variants, TypeScript, lint, subject models, all React preview builds, Chromium feature checks, draft safety, design-system interactions and attached preview artifacts. Earlier checks identified stricter imported-model typing, matrix result typing and a graph zoom bounds bug; all corrected without dropping coverage. The zoom regression now validates a plotted object containing function metadata as well as four numeric axes.
- Move this verified source checkpoint into combined draft PR #71. No production changes. Remaining graph analysis, symbolic mathematics, exact matrix arithmetic, chart variants, public parity and persistence remain open. Next dependency-ready work: printable timetable and exam-period editing using the existing planner calendar, then additional shared component variants.

## Printable timetable preview

- EDU-H.28: added guest tool and planner view, using existing calendar/free-time engine with explicit subject targets, priorities, study windows, fixed activities, breaks and printable coverage. No automatic account transfer, persistence or account writes. Print target scoped to the selected timetable. Node and both-brand browser cases added; CI pending. Registered import consent and full parity remain open.

## Local exam period editing

- ARCH-07.18.04: added local period create/rename/date editing and stable-ID sitting editing/addition within existing periods. Preserves unknown fields, rejects missing/duplicate IDs, date ranges excluding existing sittings, linked-event range changes and overlapping times. New commands deliberately rejected by the account repository pending hosted compatibility checks. Existing standalone exam saves unchanged. Node and local browser cases added; CI pending. No deletion, automatic linked-event migration or production changes.

## Verified planner checkpoint

- Source commit `b4840c4` passed [workflow 47936066101](https://github.com/h-mcv/Study_Website/actions/runs/47936066101), covering Node, TypeScript, lint, model checks, legacy and React builds, browser previews and design checks. Includes printable timetable and local exam-period editing. Account period edits, consent-based timetable import and production parity remain gated. Follow-up print-isolation and account writer guard tests are committed separately at `9b9f2bc`; their final browser workflow was still running when this verified checkpoint was selected.
- Next: structured timetable input controls, further shared UI variants and remaining planner parity.

## Structured timetable editing

- Follow-up planner source `9b9f2bc` passed complete workflow [47936233284](https://github.com/h-mcv/Study_Website/actions/runs/47936233284). Ported its print-isolation, stale preview and account-write guard changes into this branch.
- EDU-H.28: replaced delimiter-based subject/activity input with shared labelled fields, priority selection, add/remove rows and stable local row keys. Added visual target progress and retained the numerical coverage table. Reuses the existing planner availability and printable plan engine. Updated both-brand browser checks; CI pending. No new persisted formats or account writes.

## Circuit and ray diagram previews

- EDU-P.62–63 / UI-40–41: mounted the existing two-resistor circuit explorer in its established preview route, added ideal meter readings and prediction, and implemented a shared lens diagram using `thinLens` with two principal rays, virtual extensions, equal physical scale, finite/infinite image handling and prediction mode. The same lens explorer appears in family 40. Added analytic ray-intersection and circuit-conservation tests plus both-brand browser flows. CI pending. No new account writes, official content or production routing. Mixed circuits, broader optical apparatus, drawing assessment and learning-evidence linkage remain open.

## Economics simulator preview

- EDU-P.65 / UI-42: extended the existing shared MarketExplorer using the same `linearMarket` model. Added supply intercept and slope controls, policy wedge, baseline/current welfare and point elasticity comparison, reset and prediction practice. Mounted both existing economics preview slugs and reused the component in the design playground. Node parameter-boundary/welfare invariants and both-brand browser cases added; CI pending. No new account or AI writes. Price floors/ceilings, PPF, wider models and assessment remain open.

## Verified simulator checkpoint

- Source `ccae05e` passed the complete [workflow 47943285874](https://github.com/h-mcv/Study_Website/actions/runs/47943285874), including Node tests, legacy and React builds, both TypeScript configurations, lint, model checks, browser feature verification, draft recovery/account isolation and both-brand design checks. Integrated into draft PR #71. Earlier standalone model compilation rejected a `.ts` import; the ray geometry now lives with the shared thin-lens model and all checks passed.
- The structured timetable and print/account-safety follow-up are included. Four simulator tool routes use the shared design components: circuit, ray diagram, economics simulator and economics graph generator. Still incomplete: wider circuit topologies, diagram assessment, price controls, broader economics models and mastery integration.
- Separate `chatgpt/virtual-lab-preview` source `99a2dbc4` contains Hooke's law and pendulum experiments with simulated observations, fit analysis and CSV export. Node, legacy builds, TypeScript, lint and model checks passed; [workflow 47943754108](https://github.com/h-mcv/Study_Website/actions/runs/47943754108) browser verification was still running. Do not treat this laboratory as part of the verified integrated build yet. Once the source passes, incorporate its changes while retaining this verification record. No production deployment or account writes.

## Initial virtual laboratory

- EDU-P.64 / UI-40: shared Hooke's law and small-angle pendulum simulations with apparatus diagrams, adjustable controls, explicit reading collection, quantisation, graph and least-squares fit, estimates of spring constant and g, local table editing and simulated-data CSV export. Added opt-in point markers to the shared line chart. Source values come from the existing lab model. Node and both-brand browser regressions added; CI pending. No real measurement claims, persistent account writes or official coursework submissions. Additional experiments and learning evidence integration remain open.

## Verified virtual laboratory checkpoint

- Source `99a2dbc4` passed the complete [workflow 47943754108](https://github.com/h-mcv/Study_Website/actions/runs/47943754108), including Node, TypeScript, lint, model checks, all builds and both-brand browser checks. Integrated its source tree into PR #71, preserving prior simulator verification records. Hooke and pendulum experiments are now verified in the React preview. Simulated readings are explicitly distinguished from real lab measurements. Remaining experiments, curriculum and evidence links stay open.

## Daily study recommendation preview

- EDU-H.24: integrated the existing deterministic `planStudy` prioritisation model with the planner's actual open tasks, time estimates, due dates, optional upcoming personal exams and one available Dublin-time window. Includes adjustable session/break budget, explicit priority, reasons, unfinished work and missing-estimate reporting. No inferred mastery, due-card claims, automatic scheduling or account writes. Uses existing task and focus views for next actions. Added Node and local planner browser checks; CI pending. Evidence adapters, guided sessions, cross-window scheduling and rescheduling remain open.

## Verified daily recommendation checkpoint

- Source `d957feb` passed the complete [workflow 48047168630](https://github.com/h-mcv/Study_Website/actions/runs/48047168630), including Node, legacy builds, TypeScript, lint, model checks, preview builds and browser suites. Daily recommendations use the existing planner's free intervals and task estimates with the existing study prioritisation heuristic. No mastery inference or new account writes. Integrated into draft PR #71. Next: read-only projection of existing flashcard schedules and evidence, then guided learning activities with explicit persistence gates.

## Read-only flashcard evidence projection

- EDU-G.21 / EDU-H.24 dependency: added a saved-review overview in the flashcard library. Projects existing dueAt fields and recorded history only for unique questions with intact source references in readable decks; deduplicates question/session pairs, distinguishes missing schedules/history and excludes malformed, deleted, ambiguous and multi-deck references. Includes due-deck filter and explicit refresh. Does not assign mastery or change review schedules, grades, question bank or account storage. Node tests and both-brand backup workspace browser assertions added; CI pending. Curriculum mapping and using these counts in a combined planner recommendation remain open.

## Verified flashcard evidence checkpoint

- Source `7c46de8` passed the complete [workflow 48047755453](https://github.com/h-mcv/Study_Website/actions/runs/48047755453), including Node, all builds, TypeScript, lint, model checks and both browser jobs. Integrated into draft PR #71. Read-only schedule counts and question/session evidence exclude invalid links and repeated pairs; no grading, mastery inference or new account writes. Next: same-source planner recommendation integration.

## Same-source due-review recommendations

- EDU-H.24 / EDU-G.21 dependency: planner read projections may include the read-only review summary of the exact opened backup or verified account snapshot. Local planner copies deliberately exclude flashcards. Daily recommendations can suggest bounded optional review time from known due questions, with explicit estimated time, opt-out and no inferred mastery. No new write operations, data formats, provider calls or cross-source merging. Added projection, isolation and browser checks; CI pending. Guided review sequencing, actual question launch, live due scheduling and mastery remain open.

## Application integration milestone

- Source `a7bde79` passed [workflow 48048441880](https://github.com/h-mcv/Study_Website/actions/runs/48048441880) and was advanced into combined PR #71. Same-source due-review recommendations are verified.
- Added a shared React application shell with sidebar, searchable tool directory, neutral design tokens, responsive layout and eight direct workspace preview routes. Planner and backup views reuse their existing repository interfaces; no new account writer or persisted format. Unmigrated sections link explicitly to the original website rather than being described as migrated. Both-brand route/interaction coverage added; CI pending. Production config and PWA untouched. Full parity, user visual approval and cutover remain open.

## Past paper migration

- ARCH-07.20: added native React paper catalogue and direct preview route, using the existing 1,444-row public exam archive manifest. Validated document paths/cycle/identities and explicit scheme candidates by subject, year, level and language. Search, filters, paged results, direct PDF and responsive split-view. No document pairing asserted automatically, no exam answer persistence or official grade claims. Node and both-brand browser fixtures added; CI pending. Existing question finder, exam response storage, marking, recents and full viewer parity remain on legacy.

## Insights migration

- ARCH-07.22: extracted the legacy percentage/midpoint, CAO-style top-six and inclusive logged-study-window calculations into typed read-only projections. Shared chart and scatter components render real saved results on the dedicated Insights route and inside the existing backup and staging account views. Malformed or ambiguous records are excluded; absent history is unknown, duplicate-subject CAO periods are not counted. Preserves legacy midpoint and fallback-date semantics with explicit estimate labels. Node and both-brand browser fixtures added; CI pending. No new grades, mastery, student-data writes or production changes.

## Verified application migration checkpoint

- Shared React shell, direct workspace navigation, 226 shared control instances and native paper browser: [48093397818](https://github.com/h-mcv/Study_Website/actions/runs/48093397818).
- Insights: [48094539160](https://github.com/h-mcv/Study_Website/actions/runs/48094539160).
- Classes, original course catalogue, LC formula book, staging topic commands, shared-control guard and theme inheritance: [48096704148](https://github.com/h-mcv/Study_Website/actions/runs/48096704148).
- CAO shortlist and historical results: [48096992436](https://github.com/h-mcv/Study_Website/actions/runs/48096992436).
- Direct route staging account workspace selection: [48097331213](https://github.com/h-mcv/Study_Website/actions/runs/48097331213). Same-source daily study extension verified earlier in 48048441880.
- All of these remain development preview changes; no production deployment or database migration. Class and CAO commands preserve existing record IDs and fields, but fresh hosted write verification remains outstanding. See the [cutover ledger](../migration/react-cutover.md) for precise remaining gaps. Full website migration is not complete.

## Original calculator route migration

- ARCH-07.25: added ten original direct calculator routes to the React build, using shared controls, typed numeric and exact fraction logic, original motion/unit/element/readability source and explicit data limits. Includes quadratic and simultaneous equations, SUVAT, trigonometry, chemistry pH/molarity, significant figures, unit conversion, statistics, word counter and periodic table. Node and both-brand browser cases added; CI pending. Legacy production unchanged. Original automatic live-result behaviour, some exact surd simplification and graph presentation remain parity gaps.

- Scientific calculator and CAO points calculator migrated to typed React preview with shared keypad controls, expression parser, degree/radian modes, history and best-six/target calculations. CAO is LC-only. Points table shared with Insights. Direct routes, browser and numerical tests added; workflow verification pending. Existing production routes unchanged.

- Native Tests and exams workspace reads original upcoming/completed/waiting tests, examinations, sittings, grades, notes and coursework milestones. Staging result editor supports letter, LC and JC grades, unknown percentages and confirmed clearing through the guarded account writer; retains topic evidence and logged study history. Added model/browser tests; fresh hosted-write verification still required. Assessment creation, topic result editing and coursework mutation parity remain open.

- Original organisation tools now have native React routes: grade boundaries, catch-up planner, essay planner, Pomodoro (shared focus timer), coursework calendar/export, subject choice, CAO eligibility, Sraith Pictiúr, marks-needed (shared assessment model and original presets). LC-only variants are explicitly gated. Archived provisional dates and presets are not newly verified. Model and browser tests added; workflow pending.

- Verified all 38 routes and assessment backup UI through full workflow 48105305366. Added three more original subject tools: Applied Maths (projectile, collision, pulley, Euler), accounting transaction worksheets, biology diagram labelling. Shared controls and existing diagrams/physics models; no synthetic grades persisted. New model/browser checks pending CI.

- Migrated five remaining catalogue routes for generated interval/chord/cadence/rhythm practice and original oral/listening prompts. User-initiated audio and local recordings only; AI follow-ups, vocabulary persistence, exact set-work prompt parity and recording segment controls still outstanding. Browser checks cover route rendering, answers and reset; audio output needs manual device testing.

- Subject practice checkpoint e33a158 passed workflow 48106350545 (41 tools). Added original direct translation and LC grade explorer paths: explicit provider consent by action, cancellation, bounded input and mocked provider tests; legacy grade estimates labelled clearly, normalized nonnegative percentages, filters and selectable segments. Live translation availability and actual national statistics not verified. All 48 tool routes now implemented at initial preview level, subject to CI and parity gates.

## Wordbank migration extension

- ARCH-07.24: moved manual vocabulary, verb and synonym additions/edits into the existing React Classes workspace using the revision-guarded staging writer. Preserves IDs, metadata, unrelated records and existing verb conjugations; existing infinitives cannot be renamed. Backup view remains read-only. Added shared search, sorting, editing and local recall controls. Node and backup browser tests added; CI pending. Hosted compatibility, AI/photo import, learned-tense editing and explicit deletion still require work. Production unchanged.

## Past paper continuity migration

- ARCH-07.20: added bounded preview-only recents resolved against the trusted archive catalogue and a tab-local answer workspace using the legacy pageOrder/boxes/strokes wrapper. Explicit import/export with exact paper identity (legacy unbound wrapper requires confirmation), text/check editing, default-position additions and preservation of unknown fields and ink. No legacy storage or account writes, no automatic marking. Node/browser cases added; CI pending. PDF.js overlays, detection, drawing, page insertion, account storage and scroll restoration remain open.

## Games workspace migration

- Migrated the original Games directory and first five recreation games (Tic-Tac-Toe, Higher or Lower, 2048, Minesweeper and Simon) into React/TypeScript using existing rules, shared controls and explicit lifecycle cleanup. Remaining 15 games link to the original site, not falsely marked migrated. Scores are in-memory only; no leaderboards, multiplayer, account or settings writes. Node mechanics and both-brand browser cases added; CI pending. Production routes unchanged.

## Core workspace navigation continuity

- Source `5c7d13b` wordbank passed workflow 48114227579; paper answer/recents checkpoint `64ba3b8` passed workflow 48114929792; five-game source `b5d5c1e` passed workflow 48115300360. Continued migration on the combined branch.
- Added same-document navigation for web core routes only (home, planner/timetable/tasks/study, backup-backed classes/flashcards/assessments/insights/CAO, staging account). Retains the opened backup and staging session in the same React shell, uses history/back/forward, updates page titles and requested workspace views, preserves cycle restrictions and pauses media on navigation. Core planner stays mounted; hidden panels excluded from interaction. Tools, papers, games, formula book, mobile, external and query/hash routes retain ordinary navigation. No new storage or account writes. Node and both-brand browser cases added; CI pending. Hosted account-navigation tests and cross-tool/mobile continuity remain open.

## Notebook migration extension

- Core navigation source `aff9248` passed workflow 48116145136 (Node, React/design-system and browser verification). Native Classes notebook now supports staging section creation/renaming, document creation, title/section moves, search and exact round-trip plain text edits using guarded revision commands. Existing rich documents and drawings retain original data; no conversion, deletion, unsafe HTML injection or backup writes. Tests added for compatibility, subject/identity checks and read-only notebook display. CI pending. Full rich editor, canvas, math fields, attachments and hosted account verification remain open.

## Verified notebook checkpoint and native game extension

- Notebook source `224e2bd` passed [48117066792](https://github.com/h-mcv/Study_Website/actions/runs/48117066792), including Node, TypeScript, lint, preview builds and browser checks. Original rich content and account safeguards remain intact.
- Ported Snake, Whack-a-Mole and Block Blast from their original game rules. Snake retains three board sizes, four speeds, wall settings and keyboard/touch controls, with a safe full-board win. Whack-a-Mole uses the original 30-second round and randomized target timing. Block Blast retains the 16 original shapes, three-piece refill and simultaneous row/column scoring. Shared React controls, timer teardown and deterministic model tests plus both-brand browser checks. Combined source `adec5ed` passed the complete [48118858864](https://github.com/h-mcv/Study_Website/actions/runs/48118858864). Eight native games; twelve still on legacy. Persistent settings, leaderboard reporting and multiplayer remain gated.

## Paper annotation data and blank-page editing

- ARCH-07.20: added bounded percentage position editing for recognized text/checkbox fields, blank-page insertion/removal with explicit confirmation, pen colour selection and pointer ink drawing on a separate coordinate preview. Uses the original stroke shape and page IDs, preserves unknown ink and fitting metadata, and supports page-scoped undo. Drafts remain tab-local, with explicit import/export and no account writes. Model and both-brand browser tests added; source `36b57bf` awaits complete workflow verification. This is not a PDF.js overlay: exact printed-page alignment, original automatic detection, legacy answer-store integration and marking remain open.


## Owner scope decision — 10 December 2026
- Exclude Sparky-generated interactive chat responses (EDU-S.77 and related AI-response clauses). No in-chat component selection, charts, quizzes, simulations, structured response rendering/streaming or special prompting. Preserve normal Sparky and existing AI-powered study functions. Continue the website-authored reusable design system and simulations, including validated config/model registry and isolated state. Stage I remains the immediate priority; no production cutover authorised.
- Stage I checkpoint 8fc8a29: all six jobs passed (48594294838), including strict application typecheck/lint, all three brands' zero first-party JavaScript dependency gate, Node and legacy regression, notebook/games, mobile workspace, planner and installed-worker upgrade fixtures. The 345 React application .ts/.tsx source files are not proof of complete feature parity. Live hosted account/provider, physical devices, main reconciliation and approved cutover remain open.

- Follow-up reconciliation: restored main's daily-game automatic resume, preview isolation and canonical sharing; explicit reviewed curriculum-cache import; older owner-scoped editor drafts and paste separators. Full checkpoint 3b8707f passed all six jobs. Latest ac5fe61 strict type/lint/zero-JS checks passed; remaining full regression in progress. See [Stage I reconciliation](../migration/stage-one-reconciliation-2026-12-10.md) for precise limitations and remaining gates.

- Recovery checkpoint: code `498c4e4` integrated after [all six regression jobs passed](https://github.com/h-mcv/Study_Website/actions/runs/48638735649), including 663 Node tests and all-brand native TypeScript gate. Added lossless notification IDs, official-source-linked LC cohort resolution and shared assessment-result codec with fractional boundary corrections. [Stage 1 acceptance table](../migration/stage-one-reconciliation-2026-12-10.md#final-foundation-checkpoint-for-this-recovery-session) records verified implementation and remaining hosted/device/semantic parity gates. Stage 1 is partially verified, not complete. Main and live sites unchanged.

- Foundation closure follow-up: curriculum registry, subject-editor/notification work and expanded revised LC assessment weights integrated through `46c0d51` after all six jobs passed ([48652589368](https://github.com/h-mcv/Study_Website/actions/runs/48652589368)), including 669 Node tests. [Acceptance checklist](../migration/stage-one-user-acceptance.md), [ledger](../migration/stage-one-reconciliation-2026-12-10.md#stage-1-foundation-closure-follow-up). No production deployment or database changes. Vercel quota remains the hosted-preview blocker; formal hosted/device and semantic parity acceptance remains open. No Stage 2 implementation started in this session.

- Master-plan re-audit: six reachable legacy adaptive modes and direct deck testing restored (b6e8bf1); private labelled deck diagrams and practice restored (468ac8e). Both full six-job workflows passed and were integrated. Follow-up shares cohort assessment presets and restores incomplete diagram fields; route-matrix coverage added. See [Stage 1 master comparison](../migration/stage-one-master-comparison.md) for precise exit gates and evidence. Stage 1 is not formally signed off; no Stage 2 expansion or production changes.

- Verified final code candidate `b1d41cf`: all six jobs passed ([48660607656](https://github.com/h-mcv/Study_Website/actions/runs/48660607656)), 677 Node tests, all-brand strict native graph and build checks, browser suites and synthetic release packaging. The intermediate e78c462 passed all six as well. Formal Stage 1 remains partially verified: real hosted and installed-device acceptance, residual semantic reconciliation, and release approval remain open.

- Legacy import parity follow-up: `abb4241` restored custom Quizlet text/row delimiters, wrapped definitions, deterministic numbered PDF table extraction, review/edit/exclude/swap, existing section placement and owner/brand/revision-bound draft recovery. All six jobs passed ([48662830904](https://github.com/h-mcv/Study_Website/actions/runs/48662830904)); integrated. `69d6dec` adds creation of new private decks directly from reviewed pairs, atomic change of deck subject with old folder membership removal and unchanged card/review identities, explicit duplicate and malformed-record refusal, and return to AI generation source without discarding notes. Browser fixture exercises custom separators, swap, review edits, recovery and failed-save retention. Initial browser locator failed on nested textarea label; `008b144` supplies explicit accessible names, and corrected planner/foundation browser job passed. `cb357bf` restores multi-photo/scan source extraction and a second AI verification pass with exact per-index keep/fix/drop validation, no unreviewed save, duplicate skipping and explicit failure/partial notices. Local PDF text (up to eight pages) and selected rasterised pages (up to four images total) share the pinned renderer. The original source file is never uploaded. The existing per-request provider limits require sequential image processing rather than submitting arbitrary PDFs/many photos as one request. The total selected suggestion cap is 40; when reached, remaining sources are explicitly reported. User-reviewed AI batches are still in-memory/exportable, not yet covered by the same durable editor-draft store. The new `fbd0540` binds sequential requests to their initiating account; a replaced account must not receive earlier student notes. Full final CI evidence follows.
See [master comparison](../migration/stage-one-master-comparison.md#import-and-deck-management-reconciliation). Stage 1 remains partially verified; no Stage 2 expansion or production changes.

### Verified import checkpoint and remaining gates

- `008b144`: all six jobs passed ([48663554594](https://github.com/h-mcv/Study_Website/actions/runs/48663554594)), 684 Node tests and corrected reviewed-import browser fixture. `fbd0540`: all six jobs passed ([48663821433](https://github.com/h-mcv/Study_Website/actions/runs/48663821433)), 685 Node tests, including initiating-account isolation across sequential AI calls. Both integrated using non-force expected-head updates.
- `105e79b` restores desktop card-front/back search and subject filter chips by reusing the same library projection as mobile; selecting a subject also selects its mixed-practice scope. Both-brand planner/foundation browser job passed, all four worker jobs and 685 Node tests passed ([48664338954](https://github.com/h-mcv/Study_Website/actions/runs/48664338954)); final full-site regression pending at inspection.
- Performance evidence from the successful 008b144 CI build: keyless preview main chunk LC 1,687.69 kB / gzip 539.10 kB, JC 1,664.11 kB / gzip 532.54 kB. This is a build-size measurement, not device latency; further route-specific chunk splitting and physical-device performance/accessibility testing remain needed under the master parity gate.
- Next source gaps to reconcile: original multi-row manual deck editor / single atomic save, durable AI-generated source/review drafts, richer legacy speech modes and remaining semantic differences. No automatic upload, unsafe shared-deck editing or production data changes were introduced. Hosted current-code Vercel deployment remains unavailable and installed-device acceptance cannot be claimed.

Final verified checkpoint `105e79b`: [48664338954](https://github.com/h-mcv/Study_Website/actions/runs/48664338954) all six jobs successful, 685 Node tests, both brands, hub, strict TypeScript/lint/native graph, four browser worker suites and synthetic production packaging. Three-way audit: 21 same changes, 37 main-only paths, 410 migration-only paths, 51 divergent paths. These are paths, not missing feature counts. Manual acceptance and remaining semantic reconciliation still open. No production changes.

## Stage 1 faithful recovery · 13 December 2026

- Verified GitHub heads `b1e4352` (main), `dfa0feb` (parity-first) and `6427a6a` (earlier development). The attached `migration/stage-one-faithful-recovery` worktree starts at `dfa0feb`. The production HTML and builder are unchanged against pinned main. The user's uncommitted exam-marking work stays in the original checkout.
- Ran the pinned LC reference and React on separate loopback ports with the same intercepted account, state, fixed Dublin date and 1280 × 900 viewport. The rejected code opened the generic Classes tabs with Topics active and nested the notebook controls, omitted the dashboard CAO strip and kept detached flashcard management. Inspected both sides visually. Native recovery restores the route entry points and dedicated interfaces described in the [parity ledger](../migration/stage-one-parity-ledger.md), with separate evidence for matched states and remaining differences.
- Real staging browser login returned HTTP 200 on password token, user and owner-scoped state reads. Seven example classes displayed and remained visible after reload. Study-data writes were blocked during the smoke. The code check separately exercises scoped writes with synthetic fixtures.
- Checks before the timetable/language integration passed for strict typecheck, lint, shared control gate, 19 targeted planner and control tests, all three original static builds, and LC/JC synthetic parity shell. The earlier full Node run had one regression from a callable field in the planner data projection; the field now lives in repository result metadata, and the same repository test passes in the targeted suite. Full integrated rerun is still required.
- Remaining work starts with matched timetable/editing, language, flashcard creation/recovery and Study Mode journeys, then the unverified families and provider/device gates in the ledger. Approval service limits briefly interrupted work before the Study Plan batch. The resumed batch is in the recovery worktree. No production deployment, merge or database migration.

- Integrated checkpoint so far passed 730/730 Node tests, the three static build variants, strict TypeScript and lint, synthetic LC/JC parity-shell and both-brand design suite. The notebook Chromium suite passed read/write, printing and canvas workflows. The desktop flashcard Chromium test initially found missing insertion controls; restoring them made the full synthetic edit, draft restore, atomic reorder, paste validation, offline batch and reconnect sequence pass. The general preview test's old notebook selector was revised to verify the dedicated read-only editor.
- Both brands produced 24 desktop pairs and five dedicated PWA pairs each. In the first PWA comparison the shared desktop-style controls displaced the full mobile deck and flip experience. The mobile account path now reuses the faithful library and preserves the smaller mobile detail and slide/flip behavior. Captures used synthetic transport with blocked WebSockets. The actual mobile web install, speech, offline and cross-device tests are separate gates.

- Local checkpoint `20ac9b1` was packaged from its exact clean commit with the isolated staging project for LC and JC and the keyless SpeedyStudy hub. The build remains an interim testing checkpoint. The LC/JC production-config browser suite, release-candidate builds and worker handoff/rollback fixtures passed on that checkpoint.
- Settings now opens as the original overlay from an active desktop workspace. The profile footer uses an owner- and revision-checked write. The Study preferences dialog returns to the underlying workspace. Both brands passed synthetic save and reload, discard, Escape protection and nested modal checks. Paired captures show remaining differences in the school, appearance and communication controls.
- Past Papers opens directly to the shipped brand's subject directory and restores the year list, inline AI search, answer toolbar and local-folder fallback. Both brands passed the real manifest/PDF.js and guest answer reload checks, including selecting the local archive after blocking its CDN. The provider path was exercised with intercepted responses. The paired run captured 31 desktop and five mobile PWA states per brand, including the PDF viewer and answer-box selection. The original shared topic cache and real provider response remain separate verification gates.
- The notebook draft suite now serves its compiled stylesheet, asserts real formatted text and independent margin writes, and reproduces drawing/text actions. Preventing the canvas pointer default keeps the new maths text field focused when it opens. The full draft-browser suite passed. Node 730/730 at the archive/viewer integration checkpoint. Next source pass covers duplicate-class review, remaining Study Mode flows and the open flashcard test/creation modes in the ledger.

- Exact `aedd818` interim build passed typecheck, lint, both-brand design suite and real public PDF/local-archive verification. Its LC and JC launchers served the direct Classes and dedicated PWA paths, and its hub launcher served the hub. General preview regression found the non-parity marking scheme selector concealed inside the new legacy-style options. The preview-only selector now stays inline and the three-brand preview suite passed again.
- Restored duplicate-class review, keeping unticked changes confined to the exact selected weekdays and preserving stable IDs, linked reminders and managed classes. Both synthetic account variants passed cancel, save and reload. Current Node checkpoint passed 732/732, including exact weekday removal and stale/linked review protection.
- Study Mode now preserves the underlying route, restores the original launch dialog and full-screen task/break/next flow, auto-opens the current scheduled block with its plan, and returns from the compact timer to the current workspace. Matched original/recovery study stages and the post-session checklist. The synthetic time switch initially exhausted the comparison fixture token; the fixture now remains valid across the morning and afternoon. Draft and planner/foundation browsers passed. Next ready work is the original task dialog/dashboard shortcut, followed by Search's actual study-record results and direct actions.

## Stage 1 implementation sprint checkpoint · 2026-12-14

- Signed-in Search opens original record dialogs in place. Tasks use the original add/edit form from Tasks, Dashboard and Search. Study Plan topic entries reopen their matching history. Both brands captured those states with synthetic records.
- Both brands passed synthetic onboarding, setup recall, photo guidance and study-preference interactions. LC passed original/candidate adaptive selection, session player, pause/reload and guarded legacy session recovery. Settings appearance has focused synthetic persistence checks.
- Four live equation solvers use the original form structures. Strict TypeScript passed after integration. The combined parity and build smoke checks still need the sprint rerun. See the [parity ledger](../migration/stage-one-parity-ledger.md) for open original workflows.
- The school period builder, temporary onboarding tour, original chat composer, flashcard source review and Garmin settings landed. Both brands passed the synthetic parity shell with guest Search edits saved across reload. Both phone-width adaptive checks passed through grading, pause, reload and resume. Ten focused admin and Search checks passed. Live admin and provider verification remain open. Continue with listening extracts in the multi-card editor. Production remains on the original release path.

## Stage 1 implementation sprint checkpoint · 2026-12-15

- Restored the shared flashcard creation destination, private listening extract editing and read-only course insights, exam schedule editing, the weekly study timetable, notebook equations and media, chat dialogs, marking scheme split-view rendering, and the original planning choices and remaining calculator surfaces in this batch.
- Full Node regression passed 741/741. Strict TypeScript and lint passed. Both-brand synthetic parity shell and all three keyless preview variants passed at the calculator checkpoint. Focused Chromium checks also passed for notebook equation and image edits, private flashcard draft/atomic save/reload, and mobile adaptive session recovery. Exact packaging and account smoke remain independent checks.
- Continue reconciling individual game behaviours and the remaining notebook, flashcard and school cases in the [parity ledger](../migration/stage-one-parity-ledger.md). Automatic review blocked reinstating specification extraction and coverage mapping under the Stage 1 extraction restriction. The read-only results are available. Live providers and installed devices remain separate checks. The production build path is still the original app.


## 15 December 2026 — owner-approved main source integration

- Owner tested the recovery application and requested merging it to main, with the remaining issues to be fixed later. Recovery checkpoint `4dcd0e634b1cff16bbba3ec4396c4dec14540c32` is the basis for normal React/TypeScript development. The original HTML remains a reference and rollback source.
- GitHub Actions run 49506233627 passed the staging acceptance package, Node/legacy builds and all six worker-browser jobs. The integrated preview job passed typecheck, lint, native graph, three-variant preview build/browser checks, then failed at the synthetic production-account game-progress saved confirmation. Later checks were skipped. Resolve that failure and finish live account/provider/device safety checks before approving production.
- Main source approval does not grant live database or deployment approval. Retain the existing fail-closed production build policy; no Vercel release variables or production aliases are changed. See the acceptance record and parity ledger for remaining work.

## Hello chat integration — 2026-12-15

- StudyLC's existing authenticated chat route now defaults to a separate Hello iframe, with a top-level service selector and direct new-tab fallback. StudyLC chat retains its existing service and draft protection; StudyJC is unchanged. No StudyLC credentials or account data are passed to Hello.
- Browser regression coverage uses an intercepted synthetic Hello page and checks the default, both switching directions, external fallback, unchanged JC behavior and unsent-draft protection. Source edits reviewed through GitHub; local compilation/browser execution unavailable in this environment. Actual Hello framing headers and authentication could not be verified; the next gate is CI and a real-browser Hello login test before merge/deployment.

## Hello embedded-mode follow-up — 2026-12-15

- Following the Hello developer's reported implementation, StudyLC now requests the previously agreed `/chat?embed=true` (corrected to the route specified by the Hello developer; not independently verified) route while retaining the ordinary chat URL for the new-tab fallback. The iframe permits user-activated Storage Access API requests and attachment downloads, subject to browser policies; it remains sandboxed and cannot navigate the parent. Native chat and StudyJC are unchanged.
- The synthetic browser fixture checks the separate embed and standalone URLs and sandbox permissions. Prior PR #79 regression run 49547401501 passed both parity-shell jobs (including production parity); the full run failed on the unrelated production-account-candidate game progress assertion at line 219. This follow-up has not been built or browser-tested locally.
- Hello's deployed HTTP response and implementation are not reachable from this environment. No technical handoff or event schema was supplied, so no speculative cross-origin event handlers, token exchange, SSO or unread-count integration were added. Next gate: verify the deployed embed/login with a real browser, obtain the documented Hello protocol and approved parent origins (including any GitHub Pages deployment), and integrate only validated events.

## Chat navigation recovery — 2026-12-15

- Root cause in the source: the desktop parity sidebar hid Chat for all unverified/guest StudyLC sessions, including the account-keyless GitHub Pages backup. Hello uses its own sign-in and does not require a StudyLC account. StudyLC now shows Chat to guests and renders the shared Hello panel without creating a native chat service. The native toggle presents a StudyLC sign-in action for guests; verified accounts retain their native chat workspace and draft guard. StudyJC remains unchanged.
- Added synthetic guest coverage for sidebar navigation, embedded Hello, switching both ways and withholding native chat without a verified StudyLC account. The corrected embed route remains the developer-specified `/chat?embed=true`. No local compilation or live browser test performed; GitHub Actions and real Hello login remain the verification gates.

## Hello SDK v1.0.0 consumer integration

- Vendored the supplied plain JavaScript SDK bridge and TypeScript declarations under `preview/src/features/chat/hello-sdk/` without altering its protocol or origin checks; used a custom React frame to preserve the existing service selector. The supplied SDK documents Hello commit `52790458cc7effb4a8ad67253e7b70d9d542cd0b`, canonical embed URL `/app/chat?embed=true`, and exactly one supported parent origin (`https://studylc.vercel.app`). No npm dependency or lockfile change required.
- The bridge validates the frame window, origin, exact schema and protocol version, subscribes with `hello:connect`, retries, resets and disposes with the iframe. The sidebar displays a distinct Hello unread badge only while the bridge is mounted and the informational Hello status is signed in; unknown, sign-out and teardown clear it. Hello's reported theme is scoped to the chat panel, not the student's saved StudyLC appearance. Guest and native account gates are unchanged. GitHub Pages and previews retain the iframe and new-tab fallback but do not attempt the restricted bridge.
- Supplied SDK's five Node tests passed on the extracted upload; added those tests to the repository's normal suite (including rejection of GitHub Pages origin), plus production-style browser fixture assertions for handshake, auth status, unread count, theme and cleanup. Full repository checks not executed locally. Live end-to-end testing remains blocked by Hello's reported `frame-ancestors 'self'` response until its hosting developer publishes a compatible configuration. SDK v1 does not support SSO, friend-request counts, parent-to-Hello theme commands or off-page unread updates.
