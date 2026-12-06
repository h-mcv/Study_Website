# StudyLC Next progress

The [master specification](master-spec.md) governs this programme. The local copy is the 6,726-line file at GitHub commit `ded2eb4ec7215ea14c592328fbbb81aaeffe2358`, blob `0621ccc937c2393170b0f95b3ad25ed45b8cf35a`. The development branch is `codex/studylc-next`, based on the current checkout's `2d0b1f5812725cf24d303b697c1952b01d6cceec`. That commit is the rollback reference for this checkpoint. The upstream roadmap branch supplied the document only. Its older application code was not merged.

| Phase | Scope | Status |
| --- | --- | --- |
| 00 | Repository discovery, safety and baseline | IN_PROGRESS |
| 01 | React, strict TypeScript and Vite foundation | NOT_STARTED |
| 02 | Typed services, state ownership and data safety | NOT_STARTED |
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

Start with `git status --short --branch`, [AGENTS.md](../../AGENTS.md), this tracker and the linked matrix. Complete the remaining Phase 00 acceptance checks in the parity baseline before Phase 01. Update the matrix with separate implementation and verification evidence after each checkpoint.

## Phase 00 implementation and evidence

- Code checkpoint `ebdfa1a` limits publication to browser assets and adds isolated build and browser regressions. The static builder now publishes an explicit set of browser assets, excluding backend sources and local workspace files. Existing public browser assets, standalone legacy paths and the optional exam archive remain supported. See [ADR 0001](../adr/0001-static-asset-boundary.md).
- Verified three variant builds and 22 of 22 tests in an isolated copy with the checkpoint changes. The active working tree has the separately documented catalogue failure. Compared retained built files with a clean build for each variant and confirmed byte equality.
- Captured nine isolated Chromium guest cases, including calculator interactions and both colour modes. The [baseline](../migration/parity-baseline.md) links screenshots, timings, evidence limits and known risks.
- Code checkpoint `09d3875` fixes the static homepage metadata. Public checks confirmed the three live variant hosts and both mobile manifests. The initial homepage canonicals for LC and JC pointed to SpeedyStudy. The brand build now emits the correct homepage canonical in the initial response. Route-specific calculator metadata still depends on the existing browser script.
- Added the baseline [feature map](../migration/feature-inventory.md), [data map](../migration/data-inventory.md), [route inventory](../migration/route-inventory.md) and source-linked [requirements matrix](requirements-matrix.md), including each of the 50 components. Design system, Interactive and Education implementation documentation remains due in its dependency phases.
- Finish the remaining Phase 00 checks recorded in the parity baseline. The next local task is to break down desktop auth/sync and mobile flashcard navigation into exact actions and old-format synthetic fixtures. Obtain read-only evidence for the three Vercel projects and installed-PWA behaviour before marking the relevant exit checks verified. Phase 01 starts with the isolated React/strict TypeScript/Vite application shell and locked build toolchain once the governing baseline is recorded.
