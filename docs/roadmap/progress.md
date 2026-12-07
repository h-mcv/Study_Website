# StudyLC Next progress

Branch `codex/studylc-next`. Legacy rollback reference `2d0b1f5812725cf24d303b697c1952b01d6cceec`. The [master specification](master-spec.md) governs feature scope, dependencies and release approval. Its source is commit `ded2eb4ec7215ea14c592328fbbb81aaeffe2358`, blob `0621ccc937c2393170b0f95b3ad25ed45b8cf35a`. The [requirements matrix](requirements-matrix.md) tracks acceptance evidence. Priority governs scheduling, and independent work can proceed while an external gate is pending.

| Priority | Remaining work |
| --- | --- |
| P0 · Critical functionality, security and data integrity | Finish Phase 02 hosted auth, account isolation, recovery and synchronisation verification. Verify production-equivalent routing, worker handoff, installed PWA operation, rollback and release gates before replacing legacy entry points or taking write ownership. |
| P1 · Core functionality and migration | Continue Phase 03 in integrated slices across LC, JC, both flashcard PWAs and the hub. Prioritise flashcards, Smart Test, dashboard, timetable and planner, auth and settings, then remaining audited tools and parity. Start public and file-backed flows while hosted controls are pending. |
| P2 · New features and enhancements | Deliver the required design system and component playground, StudyLC Interactive and Sparky, shared platform data, exam and marking tools, personalisation, languages, coursework, planning, subject tools and wider adoption in dependency order. Requirements and acceptance criteria remain in the matrix. |
| P3 · Optional refinements and non-critical edge cases | Batch presentation polish and rare cases that have a safe fallback. Extend backup inspection for unusually large exports and unusual shared-set pagination formats as evidence warrants. Track must-have parity under P0–P2. |

## Completed milestones

- **Phase 00 baseline.** Static asset boundary, homepage metadata, guarded legacy storage/drafts and mobile swipe, local PWA scopes and cache updates. [Migration inventories and baselines](../migration/parity-baseline.md) retain the evidence. Hosted preview and installed-device verification carry to the parity gate.
- **Phase 01 foundation.** Isolated React, strict TypeScript and Vite entry points for LC, JC, both mobile variants and hub. Three builds and local route smoke tests verified. Preview configuration and CI are available on the branch.
- **Phase 02 local safety.** Typed compatibility readers, verified identity, cross-tab and offline/reconnect handling, CAS writes, guest import, structured draft and review inspection, and guarded private deck recovery from reviewed backups. Existing legacy sessions and IDs are preserved. Matrix checkpoint rows link earlier implementation and tests. The legacy app owns production writes.
- **Phase 03 in progress.** LC and JC web and mobile previews accept a Settings backup and offer searchable text decks and flip-through study in memory. The matrix calculator shares the legacy maths module and runs at `/tools/matrix-calculator` in both branded previews. The hub chooser is included in browser verification.

## Checkpoint 2026-12-07

- Commit `04db7fc` recovered the interrupted owner-scoped Community and older shared-set inspection and export. Comparison treats same-ID prompt edits as conflicts and honours tombstoned title matches and incomplete destinations. Shared-copy recovery is read-only.
- Guarded writes reject missing payloads with leftover sync metadata and reject device/cloud content mismatches even at the same revision. The isolated recovery view can compare and export a verified account's device copy with unmarked same-revision changes.
- Exam-marking edits in `study-prep/routes.js`, `supabase/config.toml`, `exam-archive/`, `scripts/index-exam-questions.mjs`, `supabase/functions/exam-marking/` and migration `0025` predate this checkpoint and are separate.

### Verification

- `npm run typecheck`, `npm run lint` and `git diff --check` passed. `SITE_VARIANT=lc npm run build`, `SITE_VARIANT=jc npm run build` and `SITE_VARIANT=hub npm run build` passed.
- `npm test` passed 129/130 in the working tree. The existing catalogue failure is at `tests/study-prep.test.mjs:81`. The same command passed 130/130 in a disposable copy using `git show 16aaffa:study-prep/routes.js` for the one unrelated route file.
- `npm run test:preview` and `npm run test:drafts` passed with `STUDY_CHROME_BIN` set to the installed Playwright Chromium headless shell (revision 1255). Coverage includes the new routes and backup flow, unmarked device recovery, account boundaries and cross-tab conflicts. The local macOS sandbox required an approved browser launch.
- `STUDY_PGLITE_MODULE=/private/tmp/studylc-feature-db-check/node_modules/@electric-sql/pglite/dist/index.js node --test tests/integration/study-state-cas.test.mjs` passed. `node tests/browser/staging-auth.mjs` stopped before browser launch because isolated staging configuration is absent.

## Blockers and next work

- **Hosted P0.** The staging smoke check requires an isolated Supabase project, matching public configuration and two disposable accounts. Verify real SDK auth propagation, both directions of row isolation, deployed CAS/recovery rules and the deployed Community schema and policies before wiring private operations. Community has no checked-in schema. Hosted Vercel routing and an installed-device upgrade remain due before cutover.
- **Deferred Phase 02.** Shared-copy writes need reviewed provenance and safe deletion semantics. Older shared sets omit stable card IDs. Linked history/media recovery, offline writes and full diagram interaction remain in their corresponding parity work. Existing viewers/downloads and the legacy player are available for those sources.
- **Next independent P1.** Extend the React flashcard flow with sections and supported structured card reading, using the existing board renderer. Reuse the matrix route and preview coverage for the next self-contained public maths tool. Run the hosted checks when isolated resources are provisioned.
