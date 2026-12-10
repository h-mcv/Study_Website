# Planner worker report

Branch: `migration/parallel-planner`. Ownership: planner/timetable/calendar, scheduling, tasks and planner automation. Original integration checkpoint: `448f1085f8bf4c70bf0e30e8d1f388474a54e37f`. Worker baseline: `b8b1e2b93f3b7f9e356c2eabcafda7564cb56318`. Read `docs/migration/parallel-handoff.md` before editing. Code head at report preparation: `28ee18711d1ba9d0bc4a7b645f4f86cd4f4f8d55`. This report is committed separately so the implementation SHA is reproducible.

## Implementation
- `391a4c6ecb4753fd60c45173b7bb3a10a2f9f72e`: bulk weekly template fill/clear, explicit dated regeneration, retain logged work and other dates, reject incompatible logged block times, preserve original template keys and IDs; candidate cap and no-topic label. Extended saved-study-plans tests.
- `b9fd1441d58b0ba3e4188807ee5b2ce6db180a7e`: port weekly gap target calculation (intensity, exam timing, CAO, recent completion, sleep, term start), need weighting and allocation, time/day preferences, bounded reviewable placement/extension/trimming, fingerprint validation inside existing guarded writer, graded task importance. New automation tests.
- `89cbeaa30b2eb26f7cb0bacce95f44f0e830b710`: fix lint rule on anchored regex; complete regression subsequently green.
- `629ff37bac7d4b8fd5f1b7caff4cd641065d7d10`: guided Study Mode pure timer state machine and UI, scheduled/timed/open sessions, task/break decisions, reviewed checklist, existing task reminder logic, topic updates, selective invalidation, atomic legacy-format studySessionLog and coins, duplicate session prevention. Added planner-study-mode tests.
- `28ee18711d1ba9d0bc4a7b645f4f86cd4f4f8d55`: protect non-study events with leftover automatic-study metadata, reject unreadable exam sitting rows, efficiently project review topics, show matching dated class tasks and saved study items in the calendar. Added regression test.

## Verification observed on GitHub
| `28ee18711d1ba9d0bc4a7b645f4f86cd4f4f8d55` | [48409091714](https://github.com/h-mcv/Study_Website/actions/runs/48409091714) | in_progress / pending |
| `629ff37bac7d4b8fd5f1b7caff4cd641065d7d10` | [48408465904](https://github.com/h-mcv/Study_Website/actions/runs/48408465904) | completed / success |
| `89cbeaa30b2eb26f7cb0bacce95f44f0e830b710` | [48408082975](https://github.com/h-mcv/Study_Website/actions/runs/48408082975) | completed / success |
| `b9fd1441d58b0ba3e4188807ee5b2ce6db180a7e` | [48407839170](https://github.com/h-mcv/Study_Website/actions/runs/48407839170) | completed / failure |
| `391a4c6ecb4753fd60c45173b7bb3a10a2f9f72e` | [48406903757](https://github.com/h-mcv/Study_Website/actions/runs/48406903757) | completed / success |
| `b8b1e2b93f3b7f9e356c2eabcafda7564cb56318` | [48402957465](https://github.com/h-mcv/Study_Website/actions/runs/48402957465) | completed / success |

Both Node/legacy and React/design jobs passed on 391a4c6 and 89cbeaa. First automation run failed lint only (prefer startsWith); corrected in 89cbeaa. On 629ff37, Node/legacy job completed successfully; TypeScript, lint, preview build/verification, synthetic candidate and browser draft/account isolation steps passed on last detailed inspection. See runs for subsequent statuses. Existing browser checks are not equivalent to dedicated UI scenarios for these new features. No local execution, live-account staging writes or production verification performed by this worker.

## Safety and deliberate differences
All changes are confined to planner-owned files, planner tests, and this report. Existing revision-checked command/repository path retained; no independent storage, no production data, no deployments, no merge. Weekly automation explicitly previews and requires approval rather than background write; it operates within the current week, excludes past, birthdays and full holidays, and refuses edits to supervised/manual/saved-item-linked/reminder-linked events. Extension requires adjacent free time; CAO duplicate subjects not counted twice. Custom/manual modes do not get automatic scheduling. Historical logged work and IDs retained. Category-based study methods rather than exact taxonomy text. Guided mode does not silently log work or infer grades; focus/session timers are in-memory and do not yet survive refresh or navigation away from the planner mount. Session log retains legacy isSupervised:false convention; topic checklist invalidates only relevant unlogged suggestions. These are purposeful safety differences, not claims of exact legacy equivalence.

## Remaining parity and coordination
- Full differential validation against legacy scheduling, goal/need heuristics and periodic weekly/burnout triggers; verify freshness and refresh of proposal during long-open sessions. Improve incomplete/ambiguous time data handling and precise legacy day-off/lock semantics.
- Dated override/reschedule and multi-slot/series editor parity; protect school-period derived events against inconsistent freeform edits. School period builder, presets, legacy freeform-to-school sync and school registry require coordination with account/onboarding worker; preserve IDs and user metadata when rebuilding.
- Calendar contextual actions, timeline layout/printing refinements, focus overlay/PiP, audio/Spotify/break games, persistent interruption/reload recovery remain open. Do not edit notebook/game, shared shell, or account-owned files to implement them.
- Lead/assessment worker: check task completion against linked coursework milestones and exam period semantics; Sparky dispatcher integration for reviewed planner automation only, no raw command bypass.
- Lead: extend shared browser harness to cover actual bulk template/regeneration, reviewed weekly proposal/apply and stale refusal, guided timer/checklist/reload and contextual calendar. Run disposable live staging account sync verification after integration. Check shared contracts and merge only after review.
- Complete final regression check on exact code head and document any failures before integration. This is substantial partial parity, not a declaration that planner migration is complete.

No other worker branches, integration/main, production deployments or live production records modified.


## Continuation checkpoint (2026-12-09)

Code head: `12dfde92df55e27d91d7d91a04a2698d174e6f8f`.

- `52deb02e8818e7e152e824d203a6a79e49070768`: native multi-time recurring/dated series form and exact individual-time edits; atomic validation of all times against other events/exams; retain stable existing slot IDs, unknown metadata and sibling times. School-derived and exam-linked series cannot be structurally modified or deleted from freeform planner. User-edited auto-generated series become manually controlled. Regression tests in planner-workspace.
- `f27ecdfcd4f87f49b7609937ab41fc7d6a91589a`: edit unlogged study item minutes or manual label with exact source/block/item ID; linked task/topic labels unchanged, capacity checked, historical and logged items protected. Extended saved-study-plans tests.
- `1b1f139a53a7152f53d433db7db76a006bf39b2e` and `c7cfd3a6879e03fa46715469ff0ba0f999687162`: original school period registry, interactive native period grid, same-subject adjacent periods merge and matching spans retain slot IDs; original periodAssignments updated atomically with derived class events. Preserve event IDs, teacher/notes, metadata and skip dates. Refuse conflicts and removal of final class with upcoming reminders. Tests in planner-school-periods.
- `9b4378107268cf6babf1f408e9f6bc3897001cc0`: year-specific school preset controls including supervised study and day selection. Preserve exact presetKey and original slots where spans match; reject duplicate or malformed data and timetable clashes. Tests in planner-school-presets.
- `12dfde92df55e27d91d7d91a04a2698d174e6f8f`: dashboard streak, workload check, scheduled time by category with union-based free time (overlap visible), reviewed weekly automation directly on Overview. Tests in planner-summary.

### Latest observed verification
| Code SHA | GitHub run | Status |
| --- | --- | --- |
| `12dfde92df55e27d91d7d91a04a2698d174e6f8f` | [48411433408](https://github.com/h-mcv/Study_Website/actions/runs/48411433408) | in_progress / pending |
| `9b4378107268cf6babf1f408e9f6bc3897001cc0` | [48411133490](https://github.com/h-mcv/Study_Website/actions/runs/48411133490) | in_progress / pending |
| `c7cfd3a6879e03fa46715469ff0ba0f999687162` | [48410898034](https://github.com/h-mcv/Study_Website/actions/runs/48410898034) | completed / success |
| `1b1f139a53a7152f53d433db7db76a006bf39b2e` | [48410780843](https://github.com/h-mcv/Study_Website/actions/runs/48410780843) | completed / failure |
| `f27ecdfcd4f87f49b7609937ab41fc7d6a91589a` | [48410614854](https://github.com/h-mcv/Study_Website/actions/runs/48410614854) | in_progress / pending |
| `52deb02e8818e7e152e824d203a6a79e49070768` | [48410034800](https://github.com/h-mcv/Study_Website/actions/runs/48410034800) | completed / success |
| `08768a1583ce17480aeab525c7fc29b94f6eb9b8` | [48409230015](https://github.com/h-mcv/Study_Website/actions/runs/48409230015) | completed / success |
| `28ee18711d1ba9d0bc4a7b645f4f86cd4f4f8d55` | [48409091714](https://github.com/h-mcv/Study_Website/actions/runs/48409091714) | completed / success |
| `629ff37bac7d4b8fd5f1b7caff4cd641065d7d10` | [48408465904](https://github.com/h-mcv/Study_Website/actions/runs/48408465904) | completed / success |
| `89cbeaa30b2eb26f7cb0bacce95f44f0e830b710` | [48408082975](https://github.com/h-mcv/Study_Website/actions/runs/48408082975) | completed / success |

The earlier calendar patch and report checkpoints are fully green, superseding pending statuses above. The series editor is fully green. Intermediate school model run failed during Playwright Chromium dependency installation (exit 100), after Node, TypeScript and lint succeeded; subsequent integrated checks must be used for final readiness. The new implementation has no separate persistence store. Dedicated new UI browser scenarios and live account testing still outstanding. No local execution was performed.

### Updated remaining work
- School grid and presets are implemented; the existing legacy freeform-to-school conversion (`needsScheduleSync`) still needs an explicitly reviewed migration, coordination with onboarding worker, and school-registry consolidation. Existing freeform conflicts are rejected rather than silently moved. Freeform editor cannot change structural fields of managed events; separate safe teacher/notes editing is still open. Period slots whose spans change cannot retain all prior slot IDs; class event IDs and old reminder/history records remain intact.
- Dated override/reschedule, automatic yielding of untouched self-study during timetable edits (legacy deleted conflicting auto events even before ultimate success; do not reproduce that destructive failure behavior), full scheduling differential tests, background checks, focus-mode overlay/PiP/recovery, school class taxonomy setup and shared timeline layouts remain.
- Account/lead: preserve `settings.schoolId`, `yearGroup`, `periodAssignments`, `periodBased` and `presetKey` in original schema; review local-backup initialization and account school onboarding compatibility. The planner owns the above legacy static schedule definitions for now; consolidate with account registry rather than maintain competing definitions.
- Dashboard best streak is computed from available logs and stored `longestStudyStreak`; this checkpoint does not rewrite it on read. Week breakdown includes travel, exam and supervised time and reports overlaps instead of double subtracting from free time. No automatic background mutations.
- Lead should run dedicated browser and disposable staging scenarios on exact latest code, review all remaining parity before integration, and preserve the common branch boundaries.

No integration/main merge, production deployment, or live production records modified.


## Continuation checkpoint 3 (2026-12-09)

Implementation head: `6424cffc3dc7aa515373f579bf231eadb7089e74`.

- `f58dfc8db109979d5fa938a207db0df3a4b90156`: reviewed dated move and undo for eligible recurring self-study occurrences, using existing skipDates/replacement metadata. Refuses ambiguous multi-slot days, supervised or managed events, linked reminders/saved work and clashes. Test: planner-dated-occurrence.
- `11cef84133165a264c59c6475cc91e484ee4f76a`: reviewed freeform-to-school conversion (needsScheduleSync) using exact whole-series matches, preserving times/IDs/metadata, leaving unmatched events freeform. Match eligible existing school preset events without duplication. Managed teacher/notes editing without structural edits. Test: planner-school-sync.
- `2ee12a303687224c2a43e04034820f1735e43cca`: opt-in, atomic yielding of untouched future auto-generated self-study conflicts during timetable edits. Never remove blocks on a failed edit; protect locks/pins, links, history, supervised and manual work. Historical replacement dates no longer permanently lock source series. Additional regression coverage.
- `54e10aaad9599c908752f57003f1735e0e0f5b1e`: non-diagnostic workload check-in based on two of three original pressure signals, hourly read-only proposal refresh during mounted view and explicit refresh button, valid complete CAO grade coverage.
- `b895bd1a969a9829ad93eeab7f09dd7c94dbdbd1`: all ten original timetable appearance modes (boxes, outline, monochrome, table, periods, agenda, day, subject, timeline, clock), validated accent and style persistence, overlap lanes and accessible event navigation. Test: planner-timetable-layout.
- `2d99d4e1c0b3263d40f73b4d9efb29d41b514785`: visual weekly timetable on Overview, date navigation, local planner-copy preservation of school settings, appearance and planning mode/template. No new account or storage contract.
- `91ecad0e3e857e129f4941aad926c1f2a73e4395`: distinguish visual timetable time labels from the editable event list; resolves shared browser locator ambiguity without editing shared harness.
- `7ff82b7d1dac85bee2c4d676f49f6ecb7d208558`: original task deadline groups, subject/search/importance filters, guarded quick rescheduling, missing-estimate annotation and cushion explanation. Test: planner-task-groups.
- `6424cffc3dc7aa515373f579bf231eadb7089e74`: differential comparison of native weekly template, availability and cumulative deadline cushions with original index.html functions across eight mixed schedule fixtures. Narrow fix for explicit Saturday supervised-study preset previously hidden by generic school weekend filter; holidays and days off still suppress it.

### Verification observed

| SHA | GitHub Actions | Status |
| --- | --- | --- |
| `6424cff` | [48415132870](https://github.com/h-mcv/Study_Website/actions/runs/48415132870) | Node/legacy success; TypeScript and lint success; preview pipeline in progress at observation |
| `7ff82b7` | [48414911146](https://github.com/h-mcv/Study_Website/actions/runs/48414911146) | success |
| `91ecad0` | [48414734035](https://github.com/h-mcv/Study_Website/actions/runs/48414734035) | success |
| `2d99d4e` | [48414621362](https://github.com/h-mcv/Study_Website/actions/runs/48414621362) | browser strict locator failure, fixed in 91ecad0 |
| `b895bd1` | [48414398885](https://github.com/h-mcv/Study_Website/actions/runs/48414398885) | browser strict locator failure, fixed in 91ecad0 |
| `54e10aa` | [48413932063](https://github.com/h-mcv/Study_Website/actions/runs/48413932063) | success |
| `2ee12a3` | [48413624788](https://github.com/h-mcv/Study_Website/actions/runs/48413624788) | success |
| `11cef84` | [48413290646](https://github.com/h-mcv/Study_Website/actions/runs/48413290646) | success |
| `f58dfc8` | [48412993762](https://github.com/h-mcv/Study_Website/actions/runs/48412993762) | success |
| `acaa014` | [48411605780](https://github.com/h-mcv/Study_Website/actions/runs/48411605780) | success |

The preceding checkpoints' pending statuses are superseded by successful later runs. No local execution or live disposable-account staging testing by this worker.

### Remaining / integration boundaries

- Reviewed whole-series school conversion deliberately leaves partial/ambiguous matches unchanged rather than reconstructing original IDs. Reviewed dated moves deliberately limited to safe unambiguous self-study occurrences. Weekly proposals remain current-week-only and require approval; no unattended timetable mutations. Full original next-14-day placement/heuristic equivalence is not established.
- Lead/account worker: consolidate school registry with onboarding, verify account migration and CAS on disposable staging. Lead/assessment: linked coursework/task and Sparky integration. Lead/shared shell/game: global focus overlay/PiP, audio/Spotify and break-game integrations. Timer reload/navigation persistence is an enhancement over the in-memory legacy focus implementation, not a proven legacy capability.
- Dedicated browser scenarios for new layouts, school conversion, dated moves, proposal refresh/staleness, task filters, keyboard/accessibility, and focus review remain outstanding. Shared browser harness is lead-owned; existing regression success does not replace these scenarios.
- Check final implementation head's full CI and reconcile with integration branch. This is substantial native planner coverage, not an assertion of complete application parity.

All writes are confined to assigned planner branch, planner files/tests and this report. No merge to integration/main, deployment or production data modification.


## Continuation checkpoint 4 (2026-12-10)

Implementation head: `59a3a3544d44ddbdbe83a0351be5ec9918cb4194`.

- `9e22dc79f2eb709a21a9c8990ae6a5e08a409a6e` and `aa64cb7f4ba919c4633f1ae7b14596755f7d0d3f`: bounded 14-day placement fallback, actual preferred-time subwindows, distinct-day placement for short and long proposals, separate future-week core/stretch budgets and reviewed additions, no repeated overbooking of a future week whose core is already met. Protect even empty saved plan blocks from automatic mutation. First run caught early core cutoff (180 vs 240); corrected.
- `68059d9c7fdd3767464eab809b50dd7a68aa8e13`, `06f9363c1715b6b10119501df6553e8b10c28d56`: execute frozen legacy functions directly in a Node VM and compare weekly targets and need weights (6 fixtures), daily candidate order, labels, links, minutes and interleaving (6 fixtures), and review interval fuzz/urgency (360 cases). A legacy automatic-semicolon-insertion bug in same-day sleep handling was identified; native correction is covered by an explicit difference test, rather than copying the bug.
- `c7385276d962994b3ae0f16e673f108b22d08256`: independent browser scenario runner `tests/browser/planner-parity.mjs`, builds both brands, desktop/narrow viewport, local synthetic backup and IndexedDB verification, school conversion/metadata, dated moves/undo, ten display styles and keyboard navigation, task filters/reschedule, reviewed automation, guided session log and reload. No shared harness edits. The script is authored but has not been executed in CI: lead should add `node tests/browser/planner-parity.mjs` after Chromium installation or import `checkPlannerParity(page,origin,variant)` in a fresh browser context with empty local planner storage.
- `1965a8cf7b9b5d426a37b0eb7448568ee4a8c049`: compact guided-study clock, minimise/restore, nonintrusive return prompt, planned-item progress, direct Overview and Study plan links. Timer stays in the mounted planner; global navigation overlay requires lead integration. The standalone browser scenario includes minimise/restore.
- `ac037bd26f6c32646730be5e35c79391b8d4cb01`: stronger automation source validation for malformed exam times, term ranges, skipped dates, recurring day indices and duplicate slot IDs. Genuine untimed sittings are still readable. New regression cases.
- `59a3a3544d44ddbdbe83a0351be5ec9918cb4194`: `book-daily-study` reviewed command, same-source recommendation recomputation and fingerprint inside guarded mutation, current free-window validation, atomic manual self-study event creation, exact subject and recommendation provenance, leave breaks free and tasks/review data unchanged. Tests reject stale, conflicting and past bookings.

### Verification observed

| SHA | GitHub Actions | Status |
| --- | --- | --- |
| `59a3a3544d44ddbdbe83a0351be5ec9918cb4194` | [48484810886](https://github.com/h-mcv/Study_Website/actions/runs/48484810886) | in_progress / pending |
| `ac037bd26f6c32646730be5e35c79391b8d4cb01` | [48484542995](https://github.com/h-mcv/Study_Website/actions/runs/48484542995) | in_progress / pending |
| `1965a8cf7b9b5d426a37b0eb7448568ee4a8c049` | [48484397647](https://github.com/h-mcv/Study_Website/actions/runs/48484397647) | completed / success |
| `06f9363c1715b6b10119501df6553e8b10c28d56` | [48484201313](https://github.com/h-mcv/Study_Website/actions/runs/48484201313) | completed / failure |
| `c7385276d962994b3ae0f16e673f108b22d08256` | [48484107716](https://github.com/h-mcv/Study_Website/actions/runs/48484107716) | completed / failure |
| `68059d9c7fdd3767464eab809b50dd7a68aa8e13` | [48483944382](https://github.com/h-mcv/Study_Website/actions/runs/48483944382) | completed / failure |
| `aa64cb7f4ba919c4633f1ae7b14596755f7d0d3f` | [48483696753](https://github.com/h-mcv/Study_Website/actions/runs/48483696753) | completed / success |
| `9e22dc79f2eb709a21a9c8990ae6a5e08a409a6e` | [48483592664](https://github.com/h-mcv/Study_Website/actions/runs/48483592664) | completed / failure |
| `e02c09405c74c95da4ea5148f64c9a6c78c7524e` | [48415526487](https://github.com/h-mcv/Study_Website/actions/runs/48415526487) | completed / success |
| `6424cffc3dc7aa515373f579bf231eadb7089e74` | [48415132870](https://github.com/h-mcv/Study_Website/actions/runs/48415132870) | completed / success |

The previous checkpoint `e02c094` is fully green. Corrected lookahead `aa64cb7` and guided-study `1965a8c` full regression runs are green. The intermediate sleep fixture initially failed because frozen legacy ignored same-day sleep; corrected differential suite passed Node. Chromium dependency installation on `06f9363` failed independently of application code, superseded by `1965a8c` success. Newest booking passed TypeScript/lint at last detailed observation; inspect current run for remaining status. The dedicated browser runner is not wired to the existing shared workflow, so no claim of execution or live verification.

### Outstanding release boundaries

- Legacy placement is not blindly reproduced: current-week openings are preferred before 14-day fallback, separate future-week budgets prevent duplicate shortfall booking, invalid or linked data blocks automatic changes, and writes require explicit review. These are deliberate safeguards. The numerical heuristic comparisons above establish parity for the listed fixtures, not exhaustive equivalence for all possible legacy snapshots.
- Lead: run the independent browser suite and fix actual integration differences; wire it into shared CI, including booking flow coverage. Account/lead: verify disposable staging live CAS, original school registry/settings/onboarding, and account-source transitions. Exam-linked account period edits remain restricted pending real verification.
- Shared shell/lead and games worker: persist the compact timer across non-planner navigation, integrate Spotify and break games, review Sparky commands and linked assessment/coursework actions. No independent storage or automatic background writes introduced. Reload persistence for guided study remains an enhancement beyond original in-memory behavior; unsaved session UI warns about this.
- Preserve all planner IDs, unknown fields and source/revision boundaries during integration. No integration/main merge, production deployment, or live production records modified by this worker.


## Continuation checkpoint 5 (2026-12-10)

Implementation/test head: `e772d889c426985e21dacae4ea70c1d788f8e067`.

- `56914fd9cd49963ed7ab7488344ecc05bfb161c1`: restored the legacy choice to print the regular weekly timetable or actual dated weekly schedule. Native preview from Timetable and Calendar, existing print-isolation contract, school closures/holidays and skipped dates honored in dated mode, actual exam sittings, linked saved study activity labels/durations and completed state. Unreadable/stale saved activity blocks are explicitly identified rather than guessed. Printing performs no mutation; unlike the legacy print action, it does not regenerate or delete existing activities. Tests: `tests/planner-schedule-print.test.mjs`.
- `e772d889c426985e21dacae4ea70c1d788f8e067`: dedicated browser scenarios now cover both print modes and exact read-only behavior, and reviewed daily booking with preserved task records. The browser runner remains an independent entry point requiring shared CI wiring by the lead.

### Verification observed

| SHA | GitHub Actions | Status |
| --- | --- | --- |
| `e772d889c426985e21dacae4ea70c1d788f8e067` | [48511901233](https://github.com/h-mcv/Study_Website/actions/runs/48511901233) | in_progress / pending |
| `56914fd9cd49963ed7ab7488344ecc05bfb161c1` | [48511702113](https://github.com/h-mcv/Study_Website/actions/runs/48511702113) | in_progress / pending |
| `c1fde08acb74f2070c0cc47a276e9e24074dee01` | [48484938953](https://github.com/h-mcv/Study_Website/actions/runs/48484938953) | completed / success |
| `59a3a3544d44ddbdbe83a0351be5ec9918cb4194` | [48484810886](https://github.com/h-mcv/Study_Website/actions/runs/48484810886) | completed / success |
| `ac037bd26f6c32646730be5e35c79391b8d4cb01` | [48484542995](https://github.com/h-mcv/Study_Website/actions/runs/48484542995) | completed / success |

Both previous booking and source-validation commits and the previous report head passed both complete regression jobs. Current printing and browser-scenario commits have passed Node regressions, legacy builds, TypeScript and lint at last detailed observation. The final preview/package jobs were still running. No claim of executing the standalone browser scenario.

### Handoff for integration and release

- Planner-owned implementation now covers the regular/dated calendar, multi-time editing, reviewed occurrence moves, school period and preset management, safe legacy adoption, dates away, reminders, task editing/groups/deadline cushions, automatic/manual/custom study plans, legacy heuristic comparisons, reviewed two-week self-study and daily recommendations, guided session review and compact timer, all ten timetable appearances, actual-schedule printing, suggested printable timetables and personal exam calendar.
- Do not interpret existing CI as exhaustive parity. Outstanding dedicated browser execution, real disposable staging verification, integrated account-school registry, linked assessment/coursework actions, Sparky commands, app-wide guided-study shell/Spotify/break games, and cross-source persistence are release gates owned by lead/accounts/games. Preserve the worker's safety deviations and identity/revision boundaries. Official exam timetable service and new roadmap tools are separate from parity with the original planner.
- Lead should run `node tests/browser/planner-parity.mjs` after installing Chromium, then integrate the branch only after its dedicated scenarios and combined regressions pass. Record actual test evidence and remaining differences in the central ledger. Review application-wide readiness before any main merge or production rollout.

No changes to other worker branches, integration/main, production deployments or production records.
