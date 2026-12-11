# Existing routes and surface applicability

Static source baseline at `2d0b1f5`. Entries are derived from `vercel.json`, both generated sitemaps and inspected static entry points. Treat this as a source inventory. It does not imply live or functional verification. The [parity baseline](parity-baseline.md) describes the small set opened in a browser.

**Yes** denotes source-indicated applicability. **Entry** denotes a guest landing or account entry. **Check** denotes unverified guest/local-state behaviour and **By action** denotes a mix of public and account-gated actions. A dash in a PWA column means the intentionally flashcard-only installed product does not expose that full browser route. Flashcard library and test views are internal to `/mobile/`. A dash in LC or JC means a brand-specific reference or catalogue entry or an explicitly LC-only tool.

| Route | LC web | JC web | LC PWA | JC PWA | Mobile browser | Guest | Signed in | Source or constraint |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | Yes | Yes | — | — | Yes | Yes | Yes | LC and JC entry. The SpeedyStudy hub separately serves its own chooser at this path. |
| `/mobile/` | Yes | Yes | Yes | Yes | Yes | Entry | Yes | Independently served PWA document on each brand; verify sign-in and installed upgrade. |
| `/openkrillion/` | Yes | Yes | — | — | Yes | Yes | Yes | Standalone game. |
| `/index.html` | Yes | Yes | — | — | Yes | Entry | Yes | Static entry alias. |
| `/mobile/index.html` | Yes | Yes | Yes | Yes | Yes | Entry | Yes | Static mobile entry alias. |
| `/study-planner` | Yes | Yes | — | — | Yes | Check | Yes | Configured SPA rewrite; private or unindexed behaviour requires review. |
| `/tasks` | Yes | Yes | — | — | Yes | Check | Yes | Configured SPA rewrite; private or unindexed behaviour requires review. |
| `/study` | Yes | Yes | — | — | Yes | Check | Yes | Configured SPA rewrite; private or unindexed behaviour requires review. |
| `/classes` | Yes | Yes | — | — | Yes | Check | Yes | Configured SPA rewrite; private or unindexed behaviour requires review. |
| `/flashcards` | Yes | Yes | — | — | Yes | Check | Yes | Configured SPA rewrite; private or unindexed behaviour requires review. |
| `/tests-and-exams` | Yes | Yes | — | — | Yes | Check | Yes | Configured SPA rewrite; private or unindexed behaviour requires review. |
| `/past-papers` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/sparky-closet` | Yes | Yes | — | — | Yes | Check | Yes | Configured SPA rewrite; private or unindexed behaviour requires review. |
| `/cao-planner` | Yes | — | — | — | Yes | Check | Yes | LC-specific rule or reference document. Verify direct JC handling. |
| `/insights` | Yes | Yes | — | — | Yes | Check | Yes | Configured SPA rewrite; private or unindexed behaviour requires review. |
| `/timetable` | Yes | Yes | — | — | Yes | Check | Yes | Configured SPA rewrite; private or unindexed behaviour requires review. |
| `/tools` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/games` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/formula-book` | Yes | — | — | — | Yes | Yes | Yes | LC-specific rule or reference document. Verify direct JC handling. |
| `/maths-helper` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/scientific-calculator` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/cao-points-calculator` | Yes | — | — | — | Yes | Yes | Yes | LC-specific rule or reference document. Verify direct JC handling. |
| `/quadratic-solver` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/translate` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/suvat-calculator` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/statistics-calculator` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/periodic-table` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/unit-converter` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/word-counter` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/simultaneous-equation-solver` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/trigonometry-solver` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/chemistry-calculator` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/significant-figures-calculator` | Yes | Yes | — | — | Yes | Yes | Yes | Configured SPA rewrite and sitemap entry. |
| `/leaving-cert-grade-explorer` | Yes | — | — | — | Yes | Yes | Yes | LC-specific rule or reference document. Verify direct JC handling. |
| `/exam-prep` | Yes | Yes | — | — | Yes | By action | Yes | Configured SPA rewrite; private or unindexed behaviour requires review. |
| `/tools/:tool` | By tool | By tool | — | — | Yes | By tool | By tool | Configured SPA tool rewrite. See concrete sitemap routes below. |
| `/feature-requests` | Yes | Yes | — | — | Yes | By action | Yes | Configured SPA rewrite; private or unindexed behaviour requires review. |
| `/tools/exam-countdown` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/grade-boundaries` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/exam-time-allocation` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/printable-study-timetable` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/study-catch-up-planner` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/essay-planner` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/pomodoro-timer` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/bibliography-generator` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/coursework-deadlines` | Yes | — | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/subject-choice-adviser` | Yes | — | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/cao-eligibility-checker` | Yes | — | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/irish-verb-conjugator` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/spanish-verb-conjugator` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/sraith-pictiur-randomiser` | Yes | — | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/graph-plotter` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/differentiation-calculator` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/integration-calculator` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/matrix-calculator` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/probability-distribution` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/chemical-equation-balancer` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/circuit-simulator` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/ray-diagram-simulator` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/economics-graph-generator` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/accounting-worksheet` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/music-interval-trainer` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/economics-simulator` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/physics-virtual-lab` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/biology-diagram-trainer` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/applied-maths-simulator` | Yes | — | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/music-theory-trainer` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/music-chord-trainer` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/marks-needed-calculator` | Yes | — | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/oral-practice` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/tools/listening-practice` | Yes | Yes | — | — | Yes | Yes | Yes | Generated catalogue and SPA tool path, filtered by build variant. |
| `/leaving-cert/exam-timetable/2026/` | Yes | — | — | — | Yes | Yes | Yes | Generated reference HTML for the applicable variant. |
| `/leaving-cert/exam-timetable/2027/` | Yes | — | — | — | Yes | Yes | Yes | Generated reference HTML for the applicable variant. |
| `/leaving-cert/maths/differentiation/` | Yes | — | — | — | Yes | Yes | Yes | Generated reference HTML for the applicable variant. |
| `/leaving-cert/physics/mechanics/` | Yes | — | — | — | Yes | Yes | Yes | Generated reference HTML for the applicable variant. |
| `/leaving-cert/economics/elasticity/` | Yes | — | — | — | Yes | Yes | Yes | Generated reference HTML for the applicable variant. |
| `/junior-cycle/exam-timetable/2026/` | — | Yes | — | — | Yes | Yes | Yes | Generated reference HTML for the applicable variant. |
| `/junior-cycle/exam-timetable/2027/` | — | Yes | — | — | Yes | Yes | Yes | Generated reference HTML for the applicable variant. |
| `/practice` | Yes | By target | — | — | Yes | By target | By target | Configured redirect to `/tools`. |
| `/practice/:tool` | Yes | By target | — | — | Yes | By target | By target | Configured redirect to `/tools/:tool`. |
| `/exam-timetable` | Yes | By target | — | — | Yes | By target | By target | Configured redirect to `/tests-and-exams?section=exams`. |
| `/marks-needed-calculator` | Yes | By target | — | — | Yes | By target | By target | Configured redirect to `/tools/marks-needed-calculator`. |
| `/exam-question-finder` | Yes | By target | — | — | Yes | By target | By target | Configured redirect to `/past-papers?section=questions`. |
| `/oral-practice` | Yes | By target | — | — | Yes | By target | By target | Configured redirect to `/tools/oral-practice`. |
| `/listening-practice` | Yes | By target | — | — | Yes | By target | By target | Configured redirect to `/tools/listening-practice`. |
| `/mock-paper-builder` | Yes | By target | — | — | Yes | By target | By target | Configured redirect to `/past-papers?section=mock`. |

Other static entry points and resources include `/hub.html`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, both manifests and workers, favicon/icon files, `/formula-book/pages/`, `/sprite-files/`, `/openkrillion/assets/` and `/study-prep/`. Auth uses the current origin and may carry callback parameters, share tokens, or fragments on an existing path. Verify actual query routing and external aliases independently.

The build now emits the brand domain as the homepage canonical in initial HTML. Remaining risks include the SPA's script-generated tool canonicals, the historical build's root Google verification tag when no variant override is set, and redirect destinations whose Study Prep assignments differ in the pre-existing working-tree diff. Actual Vercel rewrite ordering, site aliases, auth callback allowlists and rejected JC direct requests still require verification.

## Current native route applicability

The historical baseline above remains intact. Run `node scripts/react-surface-matrix.mjs` for the current candidate's generated canonical route/brand/PWA/guest/account/index matrix. `tests/react-surface-matrix.test.mjs` checks all current tool/workspace routes and every concrete baseline HTML path except documented aliases. Index eligibility is distinct from authentication; actual previews remain noindex. See [master comparison](stage-one-master-comparison.md) for capability-level applicability and remaining live verification.
