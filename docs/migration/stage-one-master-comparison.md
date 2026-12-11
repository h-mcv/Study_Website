# Stage 1 compared with the master plan

Date: 10 December 2026. Scope: [master §0.2–0.6 and EDU-Y.102](../roadmap/master-spec.md#102-stage-1--foundations). The foundation checklist is not a substitute for the Phase 03–04 parity gate. This is a migration readiness record, not production release approval or a claim that every later roadmap capability works.

## Source and verification

- Main baseline: `d7be576941ac9cb699e3157e9796092b3c9af604`; merge base `9db414321b4c533bd5c8b125fbc2e5853750d11e`.
- `b6e8bf1` restored the six reachable legacy adaptive question modes and deck-level entry point using the shared bank. All six jobs passed ([48658803570](https://github.com/h-mcv/Study_Website/actions/runs/48658803570)); integrated non-force.
- `468ac8e` restored the deck-level labelled diagram editor and study mode, retaining legacy diagram data and owner/brand/stamp-bound draft recovery. All six jobs passed ([48659390445](https://github.com/h-mcv/Study_Website/actions/runs/48659390445)); integrated non-force.
- `e78c462` consolidates revised assessment presets and transition dates with the shared curriculum registry; does not automatically extrapolate to unverified years. Preserves historical original presets within their earlier ranges; those remain legacy-sourced. Restores unfinished diagram label text/coordinates, prevents cancelling non-cancellable saved-review start, and adds focused browser tests. Earlier intermediate typecheck failure corrected.
- `b1d41cf` adds [source-derived route matrix generator](../../scripts/react-surface-matrix.mjs) and baseline coverage tests. Run `node scripts/react-surface-matrix.mjs` from the checkout for every concrete canonical route and all eight applicability/index columns. Alias and asset routes are described in [route inventory](route-inventory.md). Node regression job [48660607656](https://github.com/h-mcv/Study_Website/actions/runs/48660607656) passed 677 tests, including matrix coverage and assessment/flashcard assertions. Full candidate verification status is recorded below.
- Three-way blob audit at integrated 468ac8e: 21 same changes, 37 main-only paths, 403 migration-only paths, 51 divergent paths. This is a path count, not a feature count. Main and migration have diverged (548 commits ahead, 54 behind); no blind merge is safe. See [reconciliation ledger](stage-one-reconciliation-2026-12-10.md).

## EDU-Y.102 — foundation requirements

| ID | Master requirement | Evidence | Completion boundary |
| --- | --- | --- | --- |
| 01 | Repository audit | Baseline, inventory, dependency maps, three-way tree audit, production preflight | Main reconciliation and approval still required before release. |
| 02 | Existing feature inventory | LEG-01–19, route/data inventories, current route matrix, native regression coverage; restored actually reachable modes and diagrams | Full behavioural equivalence is not yet certified. Do not count dormant handlers as features; review remaining intentional changes. |
| 03 | Shared data models | Typed snapshot codecs, stable IDs, subjects, planner, flashcards, assessments; unknown fields retained | Actual older records and hosted persistence acceptance. |
| 04 | Curriculum versioning | Source-linked LC/JC registry, explicit unknowns, 12 confirmed transitions, revised component weights, shared preset lookup | Full historical and later-cohort coverage is unverified; do not infer archive versions or future structures. |
| 05 | Assessment result infrastructure | Shared result codec, fractional thresholds, subject/level/cohort fields, past-paper result editing | Real account persistence, reference correctness and actual assessment journeys. |
| 06 | Shared service interfaces | Guarded owner/revision writes, account/session ports, planner and review services, bounded AI request adapters | Hosted authorisation, concurrent updates, provider and private storage. |
| 07 | Existing design system integration | Shared controls and tokens, responsive workspaces, playground, browser design checks | Visual approval, assistive technology and real-device acceptance. Later full 50-family scope is separate. |
| 08 | Public routing investigation | Both brand catalogues and direct-route tests, package metadata, legacy path coverage test | Confirm live redirect/canonical/index behavior on approved deployment. |
| 09 | Data protection improvements | CAS/recovery, owner fences, SQL rollback fixtures, guarded admin actions and grant review | Real staging admin secret setup/authorisation and approved production preflight. |
| 10 | Testing infrastructure | CI, Node/strict TS/lint/native graph checks, four browser worker suites, packaging checks | Real installed PWA upgrade, offline, rollback and hosted provider checks. |

## Phase 00–04 comparison

| Phase | Current evidence | Exit status |
| --- | --- | --- |
| 00 Discovery | Source inventories, baseline tests and code/route audits, explicit surface applicability | Audit performed; semantic inventory reconciliation remains open. |
| 01 Architecture | React/strict TypeScript/Vite, shared UI and reproducible three-brand builds; strict native graph checks | Implemented and automated-tested; approved deployed preview needed for full exit. |
| 02 Data safety | Typed services and guarded CAS, migration readers, rollback fixtures and synthetic isolation tests | Implemented and partially verified; hosted compatibility still required. |
| 03 Complete migration | Native desktop/PWA workspaces, original data adapters, six restored adaptive modes and deck diagrams | Partial parity verification; narrower legacy behaviors and remaining source differences require acceptance/reconciliation. |
| 04 Parity gate | Mobile worker lifecycle/rollback fixtures, public release catalogue and alias tests, production preflight | Not signed off. Physical devices, real hosted integrations, visual/performance/accessibility and final approval are outstanding. |

## Capability applicability

This complements the generated route-level matrix and the existing [LEG feature inventory](feature-inventory.md). LC/JC web includes ordinary mobile browsers. "Subset" means the compact flashcard PWA exposes only relevant parts; it is not a full desktop application. "Account" denotes actual private actions after verified auth, not a guest-preview capability.

| LEG family | LC web | JC web | LC PWA | JC PWA | Mobile browser | Guest | Signed in / constraint |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 01 Navigation/landing | Yes | Yes | Subset | Subset | Yes | Yes | Yes; separate hub chooser |
| 02 Auth/profile/onboarding | Yes | Yes | Subset | Subset | Yes | Entry | Account |
| 03 Sync/recovery | Yes | Yes | Subset | Subset | Yes | Local/backup | Account |
| 04 Flashcards/editor | Yes | Yes | Subset | Subset | Yes | Backup | Account; desktop editor broader |
| 05 Card types/media | Yes | Yes | Subset | Subset | Yes | Backup where readable | Account; private media access |
| 06 Adaptive review | Yes | Yes | Subset | Subset | Yes | Local/backup study | Account for synced/AI review |
| 07 Drafts/community | Yes | Yes | Subset | Subset | Yes | Entry/backup | Account; publication explicit |
| 08 Planner/timetable | Yes | Yes | No | No | Yes | Local planner | Account |
| 09 Results/Insights/CAO | Yes | Yes except LC-specific CAO | No | No | Yes | Backup | Account |
| 10 Papers/PDF/index | Yes | Yes | No | No | Yes | Public browse | Account for saved answers |
| 11 Course specifications | Yes | Yes | Study context only | Study context only | Yes | Source links | Account analysis |
| 12 AI assistant | Yes | Yes | Study AI only | Study AI only | Yes | Entry | Account/provider; no in-chat interactive renderer |
| 13 Wordbanks/languages | Yes | Yes | Relevant cards | Relevant cards | Yes | Public tools/backup | Account edits |
| 14 Public tools/reference | Yes | Variant-gated | No | No | Yes | Public | By action |
| 15 Messaging/admin | Yes | Yes | No | No | Yes | Entry | Account/membership/admin role |
| 16 Games/themes/closet | Yes | Yes | Appearance subset | Appearance subset | Yes | Public games | Account rewards/leaderboards |
| 17 Watch/Spotify | Yes | Yes | No | No | Yes | No | Provider/device approval; Spotify disabled |
| 18 Flashcard PWA | Yes | Yes | Yes | Yes | Yes | Entry/backup | Account; real install testing pending |
| 19 Study Prep | Yes | Variant-gated | No | No | Yes | Public tools | Account history where applicable |

No means not part of the compact installed product. These are source applicability assignments, not evidence that every physical-device workflow passed.

## Open decisions and blockers

- Keep the Stage 1 row IN_PROGRESS/PARTIALLY_VERIFIED until Phase 03/04 acceptance is evidenced. Do not convert a passed unit suite into complete feature parity.
- Existing migration differences requiring review include the narrower ordinary assistant's typed/confirmed actions, simplified walkthrough rather than legacy live-component manipulation, privacy-minimised analytics, and the remaining semantic reconciliation of main-only/divergent paths and test assertions. Do not restore arbitrary AI writes or unsafe unconditional admin state replacement to achieve superficial parity. The owner's explicit exclusion applies only to Sparky-generated in-chat interactive responses.
- Unknown curriculum/component combinations, historical mappings and later cohort data are not fabricated. New educational capabilities and all remaining later design-family expansion follow the roadmap; not required to invent them during parity migration.
- Hosted preview quota previously blocked the candidate. A previously ready deployment is not proof of the current code. Use only approved disposable staging accounts, no production data, and [the acceptance checklist](stage-one-user-acceptance.md).
- Physical iOS/Android installed PWA, actual account/AI/media/admin operations, accessibility and performance acceptance, approved production grant/SQL/function/config review and rollback targets remain gates. No production changes were made. No Stage 2 feature expansion was started in this checkpoint.

## Status

Candidate b1d41cf: all six CI jobs passed ([48660607656](https://github.com/h-mcv/Study_Website/actions/runs/48660607656)), including 677 Node tests, both-brand browser/design checks, all four worker suites, strict TypeScript/lint/native graph gates, three-brand builds and isolated production-account packaging. e78c462 also passed all six ([48660344171](https://github.com/h-mcv/Study_Website/actions/runs/48660344171)). The current integration includes these code checkpoints and this report. Formal Stage 1 sign-off pending.

## Import and deck-management reconciliation

- Compared main-only `AiCardImport.tsx` / `ai-card-generation.ts` with native GeneratedCards and actual reachable legacy HTML actions. The native generator already supersedes the earlier single-photo, term-only React importer; exact maximum suggestion count, explicit review/export, request cancellation, private save and structured formats are retained.
- `abb4241` restored custom Quizlet text/row delimiters, wrapped definitions, deterministic numbered PDF table extraction, review/edit/exclude/swap, existing section placement and owner/brand/revision-bound draft recovery. All six jobs passed ([48662830904](https://github.com/h-mcv/Study_Website/actions/runs/48662830904)); integrated.
- `69d6dec` adds creation of new private decks directly from reviewed pairs, atomic change of deck subject with old folder membership removal and unchanged card/review identities, explicit duplicate and malformed-record refusal, and return to AI generation source without discarding notes. Browser fixture exercises custom separators, swap, review edits, recovery and failed-save retention. Initial browser locator failed on nested textarea label; `008b144` supplies explicit accessible names, and corrected planner/foundation browser job passed.
- `cb357bf` restores multi-photo/scan source extraction and a second AI verification pass with exact per-index keep/fix/drop validation, no unreviewed save, duplicate skipping and explicit failure/partial notices. Local PDF text (up to eight pages) and selected rasterised pages (up to four images total) share the pinned renderer. The original source file is never uploaded. The existing per-request provider limits require sequential image processing rather than submitting arbitrary PDFs/many photos as one request. The total selected suggestion cap is 40; when reached, remaining sources are explicitly reported. User-reviewed AI batches are still in-memory/exportable, not yet covered by the same durable editor-draft store. The new `fbd0540` binds sequential requests to their initiating account; a replaced account must not receive earlier student notes. Full final CI evidence follows.
- Local Quizlet table parsing is heuristic for the original numbered two-column table; unrecognised pages and incomplete rows are reported and all imports must be reviewed. No direct Quizlet login, scraping, or bypass is introduced. Scanned arbitrary PDFs use the separately explicit AI image preparation route, not deterministic table extraction. Existing published decks remain protected; batches create private decks or append only to identified unpublished private decks. No production writes or data schema changes.
- Read-only Vercel inspection again shows newest ready StudyLC integration preview at `b1d5e3d`, with older JC/hub deployments. No ready hosted deployment of current code; earlier quota blocker remains unresolved. No repeated deployment attempts or production changes.

### Verified import checkpoint and remaining gates

- `008b144`: all six jobs passed ([48663554594](https://github.com/h-mcv/Study_Website/actions/runs/48663554594)), 684 Node tests and corrected reviewed-import browser fixture. `fbd0540`: all six jobs passed ([48663821433](https://github.com/h-mcv/Study_Website/actions/runs/48663821433)), 685 Node tests, including initiating-account isolation across sequential AI calls. Both integrated using non-force expected-head updates.
- `105e79b` restores desktop card-front/back search and subject filter chips by reusing the same library projection as mobile; selecting a subject also selects its mixed-practice scope. Both-brand planner/foundation browser job passed, all four worker jobs and 685 Node tests passed ([48664338954](https://github.com/h-mcv/Study_Website/actions/runs/48664338954)); final full-site regression pending at inspection.
- Performance evidence from the successful 008b144 CI build: keyless preview main chunk LC 1,687.69 kB / gzip 539.10 kB, JC 1,664.11 kB / gzip 532.54 kB. This is a build-size measurement, not device latency; further route-specific chunk splitting and physical-device performance/accessibility testing remain needed under the master parity gate.
- Next source gaps to reconcile: original multi-row manual deck editor / single atomic save, durable AI-generated source/review drafts, richer legacy speech modes and remaining semantic differences. No automatic upload, unsafe shared-deck editing or production data changes were introduced. Hosted current-code Vercel deployment remains unavailable and installed-device acceptance cannot be claimed.

Final verified checkpoint `105e79b`: [48664338954](https://github.com/h-mcv/Study_Website/actions/runs/48664338954) all six jobs successful, 685 Node tests, both brands, hub, strict TypeScript/lint/native graph, four browser worker suites and synthetic production packaging. Three-way audit: 21 same changes, 37 main-only paths, 410 migration-only paths, 51 divergent paths. These are paths, not missing feature counts. Manual acceptance and remaining semantic reconciliation still open. No production changes.


## 11 December development checkpoint

See [development closure candidate](stage-one-closure-2026-12-11.md) for restored manual batch/durable AI drafts/local speech, route splitting and the due-plus-new review reconciliation; the final code checkpoint passed 694 Node tests and all six CI jobs. Formal Stage 1 remains partially verified pending actual hosted account/device/security/release acceptance.
