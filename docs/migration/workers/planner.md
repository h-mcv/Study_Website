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
