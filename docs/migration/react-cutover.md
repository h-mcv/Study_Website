# React cutover ledger — verified preview checkpoint

Checkpoint: `3971f7f`, regression workflow [48097331213](https://github.com/h-mcv/Study_Website/actions/runs/48097331213). The existing Vercel production configuration still uses the original static app. This ledger is not permission to deploy or a statement of full parity.

## Existing workspaces

| Legacy route or feature | React implementation | Remaining cutover work |
| --- | --- | --- |
| Home, planner, tasks, timetable, study | Shared application shell, direct pages, local and staging planner, study recommendations | Exact legacy planner heuristics, integrated account navigation and all contextual actions |
| Flashcards | Typed library, editor, saved test player, recovery, offline draft handling, review history | Full structured/media editing and AI test parity, all recovery and community flows |
| Tests and exams | Saved review sessions and personal exams in planner | Original assessment workspace, result editing, official timetable, question/answer parity |
| Past papers | Native catalogue, filters, PDF and split marking scheme view | Exact pairing, PDF viewer state, annotations, answer storage, recents, question finder and mock builder |
| Classes and course specifications | Topics, staged topic edits, vocabulary/verbs/synonyms, notebook records, 41 original course spec links | Topic deletion, editable notes/wordbanks, curriculum cache analysis/import, mastery mapping |
| Insights | Legacy result projections and charts, read-only study history | Remaining legacy statistics, mastery and course coverage |
| CAO planner (LC) | Historical points, shortlist reads, staged create/edit/reorder | Deletion, full eligibility and deadline parity. Existing recurring dates were not asserted as authoritative; official CAO link provided instead. |
| Formula book (LC) | 86 original page assets, 111 entries, 27 sections, search/navigation/zoom | AI search fallback |
| Tools | 17 native routes listed in preview/src/tools.ts | Every remaining tool in original route inventory, aliases and SEO |
| Maths Helper | Original site link | Native request, reference ingestion, structured response, image, mode and conversation parity |
| Sparky chat and wardrobe | Original site link | Global assistant, all tool declarations, read/write/confirmation dispatcher, history and wardrobe |
| Games and openkrillion | Original site | Game and score/leaderboard parity |
| Auth/settings/onboarding | Explicit staging account panel; direct workspace initial view | Production auth/session, callback and account lifecycle, preferences, onboarding |
| Community | Staging read/recovery compatibility | Publishing, imports, sync and deletion, permissions |
| Mobile | Responsive React preview | Installed flashcard-only PWA, offline cache, worker upgrade, account and draft parity |

## Remaining public routes

Compare [the existing route inventory](route-inventory.md) with `preview/src/tools.ts` and `preview/src/workspace-routes.ts`. Unmigrated direct tools include scientific calculator, CAO points calculator, quadratic solver, translation, SUVAT, statistics, periodic table, unit converter, word counter, simultaneous equations, trigonometry, chemistry calculations, significant figures, LC grade explorer, exam prep and feature requests. Unmigrated catalogue tools include grade boundaries, catch-up planner, essay planner, Pomodoro route, coursework deadlines, subject choice, CAO eligibility, sraith pictiur, accounting, music trainers, biology diagrams, applied maths, marks needed, oral/listening practice. Reference pages, original aliases, manifests, service workers and auth callbacks must remain available until replacement checks pass.

## UI completion gate

226 old native control instances across 26 React feature screens now use shared primitives. The automated test rejects direct raw button/input/select/textarea markup in feature TSX. This does not certify every legacy control, every menu, every higher-level component variant, or visual parity. Check all remaining feature routes against the existing component catalogue, on desktop/mobile and in light/dark mode.

## Release gate

- Migrate remaining routes and hidden workflows with real data contracts, not wrappers around legacy HTML.
- Verify old/new behavior, staging account writes, owner isolation, offline and cross-device flows.
- Exercise the entire installed PWA and legacy draft migration, including rollback.
- Verify actual hosted routing, brand separation, SEO, callback allowlists and production data safety.
- Obtain visual acceptance and explicit production cutover approval. Keep the legacy build and migrations intact until then.

New staging topic/CAO mutations have model and regression coverage, not fresh hosted-write certification.

## Additional calculator migration (verification pending)

Ten original direct routes have been added to the React preview: quadratic solver, simultaneous equation solver, SUVAT calculator, trigonometry solver, chemistry calculator, significant figures calculator, unit converter, word counter, statistics calculator and periodic table. They use shared UI controls. Until CI and parity review, these do not clear the production cutover gate. Scientific calculator, translation, CAO points and grade explorer remain open alongside the broader legacy-only workflows.
