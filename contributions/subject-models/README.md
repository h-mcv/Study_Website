# Independent StudyLC subject-model contributions

The current source and original assertions live in `preview/design-system/subject-models`. See the [progress tracker](../../docs/roadmap/progress.md#integrated-react-preview) for current evidence. The notes below describe the contribution at handover.

This branch is a **non-shipping contribution** against the published master specification, made while the actual React development branch was local and unavailable on GitHub. It deliberately adds only this directory. It does not modify production, Supabase, authentication, deployment, legacy index.html, account data, or any of Codex's in-progress files.

## Contents and requirement traceability

| Source | Master requirements | Implemented calculation / practice foundation |
| --- | --- | --- |
| probability.ts | EDU-O 58, UI-43 | Binomial PMF, inclusive range and cumulative probability (use a range starting at zero), mean, variance, SD; normal density and interval/tail probabilities. |
| chemistry.ts | EDU-O 59 | Neutral formula parsing, element conservation, exact BigInt rational RREF, unique positive smallest-integer coefficients, original equation plus element counts. |
| physics.ts | EDU-P 62, 63 | Ideal series and parallel resistor networks, single master switch, component currents, voltages and power; thin-lens image position, magnification and orientation. |
| economics.ts | EDU-P 65 | Interior equilibrium of linear supply and demand, per-unit tax/subsidy, consumer/producer surplus, government revenue, point elasticities. |
| music.ts | EDU-Q 69–72 | Seeded original interval, chord, major-key cadence and monophonic melody/rhythm exercises; pitch/rhythm feedback; tempo-to-frequency/time playback events. |
| lab.ts | EDU-P 64 | Ideal Hooke's law, small-angle pendulum, wave properties, Newton cooling, bounded sample generation, least-squares line and residuals. |
| accounting.ts | EDU-P 68 | Seeded basic/extended double-entry worksheets, balanced journal and trial balance, income statement and financial position, integer minor units. |
| diagram.ts | EDU-R 74 | Structured label assessment with explicit acceptable answers and stable IDs, partial/missing feedback. |
| assessment.ts | EDU-J 34, Phase 10 | Weighted remaining marks, exact/estimated/unknown completed marks, best/worst/central scenarios, target for an individual component. |
| exam-time.ts | EDU-E 17, Phase 10 | Required and selected optional questions, reading/review reserves, weighted time preferences, reconciled integer-second allocations and budget feedback. |
| focus-timer.ts | EDU-H 29, Phase 10 | Serializable focus/break timer with explicit start, pause, resume, cancel, configuration, completion, restoration and elapsed-time tracking. |
| statistics.ts | UI-22, UI-29, Phase 06 | Missing-aware descriptive statistics, population/sample variance, interpolated quartiles, box plots, histogram bins, paired Pearson correlation. |
| chart-data.ts | UI-19–21, UI-28, Phase 06 | Pie segments, gap-preserving line segments, signed and percentage-stacked bars, bounded CSV escaping and common formula-injection mitigation. |
| math-notation.ts | UI-49, UI-E, mathematical input | Bounded LaTeX preflight, explicit mixed-text formula delimiters, source editing, 39 keyboard entries. |

All are pure functions and types without external dependencies, persistence, browser APIs or AI calls. They are intended to be reused by existing calculators, lessons, public tools, flashcards and Sparky model registrations, not as a second competing application. Invalid or unsupported data throws explicit errors for presentation adapters to handle. Keep assessment answers out of the student-facing view until submission.

## Important boundaries

- No actual React pages, component registry entries, graph rendering, notation editor, audio synthesizer, evidence persistence, SEO pages or mobile UI are integrated yet. Do not mark an entire master requirement as implemented or verified.
- Normal probabilities use a numerical complementary-error-function approximation, checked on reference examples. Extreme tails can underflow; tiny interval differences can lose precision. Binomial n is limited to 10,000. Display rounding belongs in the shared presentation layer.
- Chemistry handles neutral, ordinary formulas with parentheses/brackets, optional phase suffixes, and unambiguous single-dimensional balances. It rejects charges, hydrates, leading coefficients and underdetermined reactions. It balances atoms, not chemical feasibility. Use a valid unique reaction and display unsupported inputs clearly.
- Physics assumes ideal resistors and a single switch in the source loop. No arbitrary circuit topology, component tolerances, dynamic switching, real lamps or measured data. Lenses use the positive real-object distance convention; positive focal length is converging, negative diverging, positive image distance is real; null at the focal point represents image at infinity.
- Economics is the linear interior model only; no nonpositive-price corners, price controls or general welfare allocation. Tax may be negative for a subsidy.
- Music generates original note events, not recordings or copyrighted set-work content. Cadences use root-position major-key chords, not full SATB voice leading. Dictation assessment aligns onsets and independently scores rhythm and pitch; it is not a general notation parser. Use existing audio infrastructure for actual playback and stop/cleanup, with bounded duration/tempo and user-initiated playback.
- Lab outputs are synthetic and must stay explicitly labelled simulated. Pendulum uses small-angle approximation at up to 10 degrees. No coursework measurement claims.
- Accounting uses a simplified perpetual inventory sole-trader exercise, no VAT, depreciation, accruals or tax. Journal amounts are integer cents. Worksheet data is synthetic, not an official exam or scheme.
- Diagram feedback matches explicit accepted labels only, not freehand drawings or semantic/AI marking. Bind expected IDs to the correct diagram version. Unknown or duplicate IDs are rejected.

- Assessment components use explicit user- or verified-registry-provided weights and percentage targets. They must total 100%. Estimates are scenario assumptions, not statistical confidence intervals. Unknown marks use 0–100 bounds and omit unsupported central estimates. No official cohort-specific grade rounding or assessment rules are built in.
- Exam timing requires explicit question marks and selected options. It does not infer official choice rules. One second is reserved per included question; remaining seconds use largest-remainder allocation by marks and optional time preference. Reading/review time is excluded from work time. Use only as a strategy, not an official rule.
- The focus timer is a pure state transition model, not an audio/notification/browser timer service. A trusted nondecreasing clock is injected. After a clock reversal the caller must handle the error, not silently rewrite history. No automatic break starts. Completed timer time is not mastery evidence. Persist transitions through the existing owner and avoid cross-tab duplicate session events using the actual activity/session ID.
- Statistics use linear interpolation of ordered quantiles (type 7), Tukey fences, and complete-case Pearson correlation; nulls are missing, not zero. Sample variance is unavailable for fewer than two observations; constant series have no defined correlation. Histogram bins are left-inclusive, right-exclusive except the final upper boundary. Chart stack percentage denominators are separate for positive and negative values. CSV text may be prefixed with an apostrophe to mitigate common spreadsheet formula injection. CSV export still requires explicit user intent and existing privacy/permission checks.

- Math notation checks are preliminary input restrictions and source handling, not a complete TeX grammar, semantic validator, sanitizer, or equation evaluator. Do not execute formula strings. Use the actual bounded renderer, dependency security review, and existing persistence owner. Mixed text recognizes explicit backslash-parenthesis, backslash-bracket and double-dollar delimiters, not single-dollar delimiters, to avoid currency ambiguity.

## Verification so far

The actual JavaScript function bodies used to generate these typed source files were run against **844 earlier assertions** in an isolated JavaScript execution environment: 73 probability/physics/economics, 21 chemistry, 88 music, 33 labs, 164 accounting/diagram (including 50 generated accounting worksheets), 31 assessment, 113 exam timing, 100 focus timer, 31 statistics, 32 chart/CSV, and 158 notation. These are regression assertions, not independently named test cases.

The corresponding TypeScript check scripts are included. A separate static-type review addressed array narrowing while preserving runtime validation. For the second batch, the exact JavaScript algorithm bodies were likewise executed before TypeScript annotation; the full generated files still require compilation. The remote branch could not be cloned in this chat environment, and the final TypeScript files have **not** been run through the repository's compiler or full application tests. Run the included standalone checks after fetching the branch; use the existing project's TypeScript version. No claim is made of end-to-end verification or readiness to deploy.

From the repository root:

```sh
sh contributions/subject-models/check.sh
```

The check script uses the existing local TypeScript installation (or an already installed global compiler), compiles to a new temporary directory, runs the fifteen check scripts, and deletes only that temporary directory. It installs nothing.

## Integration handover for Codex

1. Preserve all uncommitted changes on the actual `codex/studylc-next` branch. Finish the interrupted flashcard/offline milestone first; do not reset, rebase or overwrite.
2. Fetch `origin/chatgpt/subject-models`. This branch is based on the older `docs/studylc-master-roadmap` commit, **not** the current local React branch. Bring across only `contributions/subject-models/` (review the diff first); do not merge older application files or restore unrelated paths.
3. Run the standalone checks, resolve any TypeScript issues, inspect formulas and assumptions, and reconcile with the actual requirements matrix and existing model APIs. If an authoritative equivalent already exists, extend/reuse it, do not introduce duplicates.
4. Move accepted models into the existing typed feature/service directories and adopt existing common validation and error conventions. Move their regression fixtures to the project's test runner and retain the reference cases.
5. Wire models to the existing React tool shell, validated interactive registry and approved UI components when their dependencies are ready. Keep one implementation for public/guest, signed-in, teaching and AI entry points. Integrate with graphing, audio, flashcards, planner and evidence only through existing interfaces.
6. Add accessibility, responsive/mobile tests, interaction and boundary checks, correct public routes/metadata and LC/JC applicability according to the master specification and actual repository. Update the real roadmap tracker with verified evidence only. Keep production untouched.

This contribution accelerates independent work; it does not replace the parity-first roadmap or authorise any production release. The second batch follows dependency-independent work from Phase 06 and Phase 10; it must not be used to bypass incomplete Phase 03–05 parity and design foundations.

## Exam practice and study intelligence
Four additional models and their tests are documented in [PRACTICE-AND-PLANNING.md](PRACTICE-AND-PLANNING.md). The latest batch adds 457 algorithm assertions (1,301 cumulative across batches); final TypeScript files and application integration remain unverified. The new models do not replace the authoritative learning engine, planner, or question-bank infrastructure.
