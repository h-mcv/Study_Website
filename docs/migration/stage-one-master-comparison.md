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
