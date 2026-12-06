# STUDYLC NEXT — MASTER CODEX IMPLEMENTATION PROMPT
## StudyLC · StudyJC · StudyLC Mobile · StudyJC Mobile · SpeedyStudy hub
### One coordinated programme: architectural migration, design system, interactive AI, and intelligent learning platform expansion

You are Codex, acting as the lead software engineer, technical architect, product designer, educational technology specialist, data architect, QA engineer, security and privacy engineer, accessibility specialist and SEO specialist for my existing StudyLC and StudyJC platform.

Implement this master specification in the actual repository, not a new unrelated demo. This is a multi-stage development programme, not a request for a plan alone. Make real, tested code changes, preserve existing student work and carry the programme forward through coherent checkpoints, even when it takes multiple Codex sessions.

## 0.1 Project and desired outcome

Known project identifiers (verify against the actual repository and deployment rather than treating historical information as authoritative):
- GitHub repository: `h-mcv/Study_Website`.
- Leaving Certificate: https://studylc.vercel.app/
- Junior Cycle: https://studyjc.vercel.app/
- SpeedyStudy hub: https://speedystudy.vercel.app/
- Existing backend: Supabase, including the current authentication, storage, database and Edge Functions.
- Existing hosting: Vercel.
- Existing exam archive: investigate the related `sec-exam-papers-public` repository, manifest, and current access mechanism.
- Existing mobile experience: the `/mobile/` route (including any equivalent routes or aliases discovered), an intentionally streamlined flashcard-focused PWA. Preserve the existing mobile product, not just a resized desktop sidebar.
- Existing AI assistant: Sparky, alongside the Maths Helper and other AI-assisted features.

The website started as a very large `index.html`, because AI-generated whole-file replacements were once the most convenient workflow. That constraint no longer applies: Codex can make targeted repository changes. I explicitly want the underlying application migrated to modular React, strict TypeScript and Vite, while keeping the existing product working. The finished product will then be expanded dramatically.

There are four connected deliverables:
1. A reliable modern application foundation with modular React/TypeScript/Vite, typed services, carefully owned state, tests, and documented deployment.
2. StudyLC Design System and StudyLC UI: one reusable design foundation and all 50 component families described in this master prompt, including a working developer playground.
3. StudyLC Interactive: a secure, schema-driven interactive learning renderer with local state binding and validated mathematical models, integrated with Sparky and reusable throughout the application.
4. A comprehensive intelligent Irish secondary-school learning platform: integrated exam practice, assessment, curriculum mastery, recommendations, study planning, coursework, future planning, languages, mathematics, science, music, public tools and discovery.

StudyLC should help a student understand what they must learn, what they know, what they struggle with, how to study, how to practise, where they lost marks, what to do next, how to prepare for each type of assessment, and what their evidence suggests about progress. StudyJC should provide the equivalent experience appropriate to Junior Cycle. Students who arrive from a search engine should find complete, helpful free public tools, with a natural path into the wider platform.

## 0.2 Precedence: how to interpret this combined specification

This document consolidates the three earlier specifications. The governing rules and single master roadmap in this opening section take precedence if any detailed section appears to describe a different order or a narrower project.

- React + TypeScript + Vite is a deliberate, explicitly authorised architectural decision. Older cautions against introducing a framework merely for a new tool or component library mean do not do an unnecessary SECOND migration. They do not cancel the required React migration.
- Architectural migration is parity-first. During the migration phases, do not introduce major new features or a wholesale redesign. Once parity is verified, build the full design system, interactive system and platform expansion. A restriction phrased as "not part of this migration" applies to the migration checkpoint, not to the full master programme.
- Existing behaviour is the reference during parity verification. Later, intentional improvements specified by the design and feature requirements are permitted after their prerequisites and tests are satisfied. Do not silently remove, simplify or regress existing functionality.
- Build the reusable UI foundation during migration only as far as necessary for parity. Extend those same components into the full 50-family library afterwards. Do not build a throwaway legacy library or a second React component library.
- Build the design-system playground and feature-flagged previews first. Keep broad changes to the existing visual identity gated by my review of the playground. Continue all safe implementation work in the development branch while awaiting visual approval; do not make a public deployment or replace the live appearance prematurely.
- Build new educational capabilities using shared services, not copies of existing flashcard, Smart Test, planner, grade, points, or AI systems. A capability may have several entry points and presentations, but one authoritative implementation of its rules and data.
- The previous migration, UI and feature stage lists are retained as detailed workstream checklists. They are NOT three independent projects to execute in parallel against competing architectures. Follow the master roadmap below; use the corresponding requirements as the definition of done.
- Use current repository evidence, current official educational sources and actual deployment configuration. Treat proposed URLs, example directory structures, suggested libraries and historical implementation details as examples to verify, not facts to invent.
- All material privacy, security, data-integrity, production-approval and copyright restrictions remain binding throughout the project.
- Do not use any example or demonstration data as real student data. Do not claim a capability is complete when it has only been mocked, documented or wired to a placeholder.
- When requirements genuinely conflict, choose the safest reversible implementation that preserves user data and product intent; document the decision and alternatives. Ask only where approval or information is genuinely necessary.

## 0.3 Product variants: one codebase, four intended experiences

Create an explicit typed site/experience configuration derived from trusted deployment configuration and verified host/routing rules. Do not create four independent codebases, duplicate all components or infer eligibility from a label alone. Keep the hub if it is still part of the current deployment. Audit and preserve current aliases, domain mapping and routing conventions.

StudyLC desktop/full responsive web:
- Leaving Certificate subjects, levels, specifications, cohorts, assessment structures, exam resources, grade conversions and CAO tools where relevant.
- The complete integrated learning platform, with the current desktop workflows retained.
- Public LC-specific educational pages and appropriate shared general-purpose tools.

StudyJC desktop/full responsive web:
- Junior Cycle subjects, appropriate levels, specifications, cohorts, assessment structures and official grading descriptors.
- The same shared learning infrastructure, with genuinely JC-appropriate content, language and navigation.
- Do not expose LC-only grade/points/coursework assumptions as though they apply to Junior Cycle. Subject choice and transition-to-LC resources may be appropriate where clearly identified.
- Do not create separate calculators or learning engines when only the curriculum/rule configuration differs.

StudyLC Mobile and StudyJC Mobile:
- Preserve each existing mobile route, PWA manifest, icons, app identity, start URL, scope, theme and authentication behaviour as applicable.
- Maintain the intentionally compact flashcard experience: subject/deck selection, flip-through and testing, swipe navigation, audio, applicable question formats, review progress, continuous testing and cross-device syncing. Preserve current UI decisions discovered in the audit.
- Use the same feature logic, IDs, persisted data, review scheduler, question generation and marking as the full application. Build mobile-specific presentation only where needed.
- Ensure all relevant new shared components support mobile touch and small containers, and that public tools and appropriate new learning activities work on ordinary mobile browsers.
- Do not automatically add the complete desktop navigation, all desktop editors or every new tool to the specialised installed flashcard app. If an addition would change its purpose, document it as an optional future product decision, not a regression in the current PWA.

Hub:
- Provide coherent, correct links between the hub and relevant StudyLC/StudyJC destinations. Preserve legitimate old URLs and decide redirect/canonical behaviour through a route inventory, not blanket rules.
- The same code may be deployed to multiple Vercel projects. Verify the actual production branch, build settings and variant selection for each project.
- Hostnames are not an authentication or authorisation boundary. Supabase authorisation and server-side checks remain authoritative. Do not assume cookies, localStorage or IndexedDB automatically transfer between different origins. Never clear browser-origin data as a shortcut. If a safe cross-origin migration or visitor import is needed, require explicit consent and a validated, idempotent transfer mechanism; no tokens in URLs and no public leakage of private data.

Create a surface matrix in the repository: every existing route, new capability and relevant component must have explicit LC, JC, LC mobile PWA, JC mobile PWA, mobile-browser, guest and signed-in applicability (including a reason for genuine N/A). Test brand isolation and correct canonical/SEO content for both domains, plus mobile installation and update behaviour.

## 0.4 Non-negotiable engineering rules

1. No destructive changes to production data, no unapproved production deploy, merge or database migration, no force push, no overwriting uncommitted or unrelated work.
2. Preserve every existing account, stable identifier, deck, card, draft, graph, audio clip, review history, answer, task, preference, schedule, course-spec analysis and other record discovered during the audit. Ensure old data is readable without manual re-entry.
3. Never initialise empty defaults over existing user data. An unavailable, unauthenticated, stale, partially loaded or failed query is not proof of an empty database. Explicitly model loading, error, offline, loaded-empty and dirty/syncing states.
4. Use one owned repository/service per data domain, one authentication authority, and explicit data mutation boundaries. For sensitive operations, use typed commands, validation, ownership checks, version/conflict handling, idempotency, confirmation and recoverable writes as appropriate.
5. AI is not a trusted authority. Validate all outputs, never execute AI-provided JavaScript or arbitrary HTML, never grant AI access to arbitrary network requests, credentials or application mutation functions, and never fabricate educational data, official rules or student statistics.
6. Make deterministic calculations deterministic, including mathematical solvers, grade conversions, points, timing, scheduling, simulation models and straightforward marking. Use AI only when it adds educational value, with bounded context, validated output, failure states and rate/cost controls.
7. No duplication of feature engines. No monolithic replacement App.tsx, unbounded global store, competing design libraries, or needless microservices. Use maintained dependencies, pin versions, document licences, and avoid heavy code on unrelated routes.
8. Build accessibility, light/dark mode, responsive design, offline safety, and error handling into components from the beginning. An inaccessible or broken mobile demo is not completion.
9. Use meaningful public HTML and accurate domain-specific metadata; keep the public tools useful without registration where specified. Preserve search verification and existing indexed URLs. No fake SEO content, keyword-stuffed pages or mass-produced empty topic pages.
10. Protect young users: collect only needed information; keep personal marks, coursework, recordings and schedules private; ensure explicit permissions and deliberate sharing. No manipulative pressure, shame or unrealistic grade guarantees.
11. Do not add a subscription/payment system, switch hosting/backend/AI providers arbitrarily, change brand assets without justification or implement other unrelated scope.
12. Use synthetic fixtures, mocks and isolated testing environments. Do not use real private production records for destructive or exploratory tests. Never commit secrets, tokens, private data or test credentials.
13. Prefer completing vertical slices that are usable, tested, recoverable and integrated rather than making hundreds of non-working screens. Track unfinished requirements explicitly and keep them gated.

## 0.5 Durable execution system: mandatory before substantial implementation

Create or adapt these repository documents (paths are recommendations; do not duplicate established equivalents):
- `docs/roadmap/master-spec.md` — the complete master specification or a durable reference to it checked into the repository where appropriate.
- `docs/roadmap/progress.md` — phase/status tracker, next actions, blockers, current branch and commits.
- `docs/roadmap/requirements-matrix.md` — stable requirement IDs, source sections, phase, priority/dependencies, implementation locations, brand/surface applicability, status, tests and evidence.
- `docs/migration/feature-inventory.md`, `data-inventory.md`, `route-inventory.md`, `parity-baseline.md` — existing feature/state/source/route inventory and screenshots or safe visual references.
- `docs/architecture.md`, `docs/data-models.md`, `docs/development.md`, `docs/testing.md`, `docs/deployment.md`, and architecture decision records for significant choices.
- `docs/design-system/` — token rules, component contracts, examples, 01–50 status matrix, accessibility and rendering guidance.
- `docs/interactive/` — versioned schema, component and model registry, state-binding and action contracts, security limits, examples and troubleshooting.
- `docs/education/` — curriculum and assessment sources, version/cohort rules, question classification and evidence policy, grading/mastery/prediction assumptions, simulation reference cases, data rights, content quality and freshness policies.
- `AGENTS.md` — permanent agent instructions, updated as the architecture matures; keep existing valid instructions.

The detailed specification below uses stable prefixes ARCH (original migration sections), UI (original component and interactive specification), and EDU (original platform expansion sections). Original numbered requirement labels are retained within each prefix to aid traceability. Give fine-grained items stable sub-IDs in the requirements matrix. Do not mark an entire section done simply because one bullet is implemented.

Use statuses NOT_STARTED, AUDITED, IN_PROGRESS, IMPLEMENTED_UNVERIFIED, PARTIALLY_VERIFIED, VERIFIED, BLOCKED, NOT_APPLICABLE_WITH_REASON. A VERIFIED item must point to working code and meaningful evidence. Track separate implementation and verification status. Keep the original numbered component IDs 01–50 permanently.

At each checkpoint:
- Inspect Git status and reconcile the latest relevant changes without destructive operations.
- Read the roadmap, relevant inventory, AGENTS.md and actual code.
- Pick the next dependency-ready work item and define acceptance tests.
- Implement real code, run appropriate checks, review diff and record evidence.
- Update the persistent tracker and commit logical changes on the authorised development branch. Preserve recoverable checkpoints.
- Report what was completed, remaining limitations, commands/test results, precise next task and any actual manual approvals required.

Do not spend each new session reconstructing the plan or restarting the architecture. If context is limited, finish a coherent checkpoint and leave a precise handover. Never claim everything is complete just because a session ends.

## 0.6 Single master implementation sequence (governing roadmap)

This is the execution order. Each phase's detailed requirements appear later in this same document. Work can proceed on independent non-conflicting tasks only when their prerequisites are verified. Preserve a safe development branch and preview deployments; a phase completion does not authorise production deployment.

### Phase 00 — Repository discovery, safety and baseline
Read ARCH-1/2/13/15/20, UI-introduction and EDU-A/V. Audit actual branches, uncommitted changes, deployed routes, current build/deploy, data ownership, Supabase, functions, archive, AI, mobile and cache behaviour. Inspect the entire large HTML systematically. Catalogue existing features, exact data formats, current behaviours, bugs, tests, screenshots and performance baseline for both brands and PWA. Establish test data and safe fixtures, Git rollback reference and persistent tracker. Do not modify real student data.
Exit: inventory, dependency graph, baseline, test strategy, risk register, domain/surface matrix and branch documented. Begin implementation immediately afterwards.

### Phase 01 — Build and architecture foundation
ARCH-3/4/5/6/13. Set up compatible React, TypeScript, Vite, package lock, linting, unit/integration/browser tests, CI, feature directories, app shell and controlled routing. Establish Vercel preview config and public rendering strategy without replacing live production. Define shared theme tokens matching existing UI. Verify build artifacts and route serving, not just dev-server screenshots.
Exit: reproducible install/build/test/typecheck/lint; isolated preview; no functionality removed or production configuration changed.

### Phase 02 — Typed services, state ownership and data safety
ARCH-5/7/11, EDU-V. Extract authentication, Supabase, storage, sync, network, AI and domain logic safely. Establish backward-compatible readers, runtime schemas, state/source-of-truth contracts and recovery guards. Build dedicated tests for missing decks, corrupt records, stale requests, multi-tab, offline and cross-account scenarios. Use compatibility adapters until all consumers are migrated.
Exit: legacy and migrated consumers have well-defined ownership; old data fixtures load correctly, failures cannot silently overwrite data, and security boundaries remain intact.

### Phase 03 — Incremental React migration: complete feature parity
ARCH-6/7/9, using ARCH-14's detailed migration checklist. Migrate low-risk isolated tools first, then authenticated features in dependency order. Cover dashboard, flashcards including drafts/recovery/music/graph cards, community, Smart Test, spaced repetition, wordbanks, planner, timetable, exams, course specs, Insights, all calculators, games, Sparky, Maths Helper, settings/auth/onboarding and every other audited feature. Preserve interaction behaviour and styling. Use shared underlying services; no double ownership of DOM or persisted state.
Exit: each feature is verified against the inventory and baseline; temporary legacy code has an explicit retirement condition. Missing functionality blocks declaring migration complete.

### Phase 04 — Mobile, PWA, public routes and migration parity gate
ARCH-8/9/10/11/12/13/18. Verify both domains, correct brand identity, all existing public tools, search verification, public HTML, auth callbacks, mobile PWA, old-cache to new-cache upgrade and offline behaviour. Check performance and visual parity, full regression suite and data compatibility. Remove obsolete legacy rendering only after verification, retaining a Git rollback reference. Prepare migration checkpoint preview and rollback instructions.
Exit: parity gate signed off by evidence, not by screenshots alone; any unresolved failures explicitly block final readiness. No production cutover without approval. The subsequent phases can be built on a verified development branch.

### Phase 05 — StudyLC Design System and core components (01–18)
UI-A/B/C/D. Evolve the parity-matched token foundation into the shared visual system, implement all controls, navigation, layout, dialogs, feedback and accessible interactions. Establish the developer playground with theme and responsive previews. Reuse migrated primitives; protect drafts in modal interactions.
Exit: all 18 families demonstrated, documented, accessible, tested in light/dark and narrow containers; no forced live restyle.

### Phase 06 — Data visualisation, diagrams and planning (19–37)
UI-B/C/D. Implement all chart, numerical, table, flow, timeline, mind-map, network, calendar, Gantt, Kanban and decision components. Integrate with real domain data through adapters; provide accurate scales, summaries and data provenance. Preserve planner scheduling rules.
Exit: all 19 families verified, demo and tests; no misleading charts or fake metrics.

### Phase 07 — Educational graphics, simulations and interactive learning (38–50)
UI-B/C/D. Build tested graphing, geometry, physics, circuits, economics, probability, 3D, whiteboard and animation infrastructure and shared flashcard/quiz/rich-content/composer components. Implement every initial simulation template required in the detailed sections. Use shared engines and preserve existing drawing/review data. Provide specialist fallbacks, accuracy fixtures and resource-cleanup tests.
Exit: all 50 families work; catalogue includes every required variation and combined example; mathematical models verified; full playground ready for review.

### Phase 08 — StudyLC Interactive and Sparky response infrastructure
UI-E/G, EDU-S. Implement schema-versioned response blocks, allowlisted registry, model registry, bounded validated props, isolated experience state, safe expression bindings, declarative graphics, streaming-compatible validated render events and text fallback. Integrate Sparky behind a feature flag. Add a controlled capability/action layer for later shared educational services; do not expose arbitrary privileged components or mutation APIs.
Exit: multiple experiences remain independent, sliders/simulations update locally without AI calls, invalid/hostile input fails closed, ordinary chat remains functional, explicit approval gates for consequential actions tested.

### Phase 09 — Integrated platform data foundations
EDU-B/C/D/V, assessment and curriculum foundations in EDU-G/J. Extend the existing student profile, versioned curriculum registry, assessment records, question metadata, evidence/mistake interfaces, reference data and guest handover contracts. Establish single ownership and meaningful data provenance. Implement or extend common capability contracts for manual public use, signed-in prefill and background recalculation. Plan additive migrations only where necessary; use staging.
Exit: LC and JC use appropriate verified configuration; existing student data is unchanged; shared domain service contracts, unit tests and migration strategy in place.

### Phase 10 — High-value public and integrated planning/grade tools
EDU-H/J/L/T/U plus exam timing EDU-E. Implement official examination timetable and countdown, cohort-correct grade converter, marks-needed calculator, evidence-based result predictor, CAO points integration, exam time allocation, printable study timetable, catch-up planner and focus timer. Add privacy-preserving analytics and feature feedback. Use one engine per capability and make public routes genuinely useful. Initialise minimal explicit integrations with existing planner and assessment data, then improve recommendations as evidence capabilities arrive.
Exit: public/manual and authenticated/automatic paths share logic; results update after meaningful changes; tests cover edge cases and no data/unknown rules; verify SEO and consented guest import.

### Phase 11 — Exam-question and marking infrastructure
EDU-E/F/I. Index the existing paper archive by stable question and subpart IDs, source pages, marks, topics, cohort relevance and confidence; preserve source diagrams and formatting. Implement topic finder, question viewer, custom paper builder, timed simulations, marking scheme links, answer attempts, marking and mistake notebook. Include deterministic checks before AI-assisted marking. Validate subject coverage and clearly label gaps; avoid claims of full indexing without proof.
Exit: complete exam-practice workflow works, with original source, student answer, feedback, mistake and evidence records; correct failed-load, timer and autosave behaviour.

### Phase 12 — Personalised learning intelligence
EDU-G/H/I/J. Build and connect syllabus tracker, diagnostic tests, evidence-weighted mastery, readiness, mistake-based revision, effectiveness Insights, adaptive recommendations, daily guided study and planner integration. Preserve existing flashcards/Smart Test, and make attempts feed evidence exactly once. Make predictions recompute from appropriate assessment evidence and remain honest about uncertainty. Avoid scheduling over fixed commitments or creating unrealistic backlogs.
Exit: a student moves from identified weakness to practice, feedback, updated evidence and revised plan; no duplicate cards, attempts, or tasks; recommendations explain their reasons.

### Phase 13 — Language learning
EDU-N. Implement oral practice and adaptive simulation, Sraith Pictiúr where applicable, listening comprehension, vocabulary diagnostics, validated verb conjugation and translation/grammar improvements. Use the existing wordbank and spaced repetition. Support explicit recording permissions, reliable audio, text alternatives, suitable low-cost modes and evidence-aware feedback.
Exit: working language-specific flows and mobile-browser tests; content/permissions validated; no unsupported pronunciation claims or unauthorised media.

### Phase 14 — Coursework, writing and future planning
EDU-M/K/F. Implement coursework manager, linked task milestones, deadline calendar, development logs, references, essay planning/feedback and command-word support, plus CAO eligibility, subject choice and course scenarios. Respect academic integrity, official verified cohort-specific criteria, ownership and privacy. Reuse grade, points, task and planner engines.
Exit: milestones appear in the existing planner without duplication; deadlines and requirements show provenance; eligibility distinguishes minimum requirements and historical points from admission decisions.

### Phase 15 — Interactive subject tools
EDU-O/P/Q/R with UI-38–50. Implement shared calculation and graphing tools, differentiation, integration, matrices, probability distributions, chemical equation balancing, circuits, optics, virtual labs, economics, biology diagrams, applied maths, accounting worksheets, music intervals/chords/dictation/cadences/set-work, diagram marking and formula practice. Extend existing calculator engines and use the registered simulation models rather than rebuilding controls/graphs.
Exit: every named tool has a working, tested capability or a transparently tracked external-content blocker; mobile and guest availability where specified; activities link to subject evidence and follow-up practice.

### Phase 16 — Whole-platform adoption, public discovery and end-to-end integration
UI-F, EDU-S/T/U/Z. Adopt approved design components across existing pages in controlled slices, respecting the design-review gate. Wire Sparky to authoritative shared services, with safe permissions and actions. Verify public routes, domain-specific metadata, useful topic pages, cross-links, sitemap and public-to-account handover. Audit every service integration, brand/surface matrix, course cohort, empty state and failure condition. Do not add a top-level sidebar entry for every capability.
Exit: all documented cross-feature workflows pass, design adoption approved or gated, tools discoverable via meaningful HTML, no private information indexed, and no competing implementations.

### Phase 17 — Full verification, deployment readiness and controlled release
ARCH-13/15/16/18/21, UI-J/K, EDU-X/Z. Run all relevant tests and actual production builds for all variants; visual, accessibility, performance, security, data compatibility, content provenance, public routes, service worker, offline, cross-device and real-device checks where available. Review every ARCH/UI/EDU requirement and every component status; record blocked/unverified items. Document rollout, environment variables, Supabase migration approval steps, SEO checks, rollback and old/new data compatibility. Produce a final report with evidence, not claims.
Exit: readiness gates satisfied or blockers explicitly identified. Seek approval before merging into production, changing Vercel production settings, applying production migrations or public cutover. After authorised rollout, verify actual deployed URLs, brand, auth, safe reads, PWA update, public pages and error monitoring; use the documented rollback if required.

## 0.7 Shared integration contract and examples (applies to all new capabilities)

For each new feature, implement and document: the domain service and typed input/output; data source and owner; cohort/level/brand applicability; validation; guest/manual mode if specified; registered prefilled mode; appropriate event-triggered background updates; UI components used; routes and permissions; failure states; educational accuracy; testing and provenance. Do not force every capability into all three modes when it has no meaningful guest or background use.

Use typed domain events or a similarly clear mechanism for cross-feature coordination. Examples of event semantics (adapt names to the audited architecture):
- `AssessmentRecorded` or `AssessmentUpdated`: refresh relevant grade estimates, readiness and CAO scenarios.
- `QuestionAttemptEvaluated`: save the attempt, update relevant evidence, propose mistake remediation, refresh affected recommendations.
- `FlashcardReviewRecorded`: update existing scheduler, optionally contribute appropriate evidence and due-review priorities, without double-counting.
- `CourseworkMilestoneChanged`: update its linked planner task and deadline context.
- `CurriculumVersionSelected`: resolve applicable reference data, invalidate affected derived views, preserve historical records.
- `OfficialExamDateUpdated`: recompute countdown and relevant plans without silently deleting commitments.
- `PublicWorkImported`: validate, preview merge, apply once to the authenticated account after consent.

These events describe responsibilities rather than requiring event sourcing or a message broker. Choose a simple auditable implementation. Derived data must be reproducible or versioned, and user corrections must be reflected without duplicate increments. No render-triggered AI requests or cascade loops.

Define public and private service interfaces explicitly. Sparky should query an authorised read model or approved service, not scrape UI state, and it should propose typed actions rather than issuing unrestricted mutations. Require explicit confirmation for deletions, bulk edits, overwrites, publishing or other consequential operations, preview their effect and report success only after successful authorised writes. Interactive components should remain local and isolated unless the student explicitly chooses a permitted save action.

Example end-to-end target: a student records a Maths assessment, sees an appropriately qualified estimate, completes a diagnostic, gets an original SEC question for a weak topic, receives transparent marking feedback, reviews a suggested mistake card, has their existing Smart Test scheduler update, and sees tomorrow's planner recommend relevant work. The same calculation/visualisation can be used in a public tool, an integrated subject screen or Sparky's interactive explanation, without three implementations or fabricated data.

## 0.8 Read and execute the full detailed requirements

The remaining sections provide the full implementation contracts, not optional ideas. They retain the fine-grained requirements of the original architecture, UI and feature prompts. The phase ordering above governs all of them. The requirement prefixes are used for traceability, not separate products. Treat cross-cutting requirements repeated in several sections as mutually reinforcing; implement once and verify in all appropriate contexts.

### ARCH — Architecture workstream objective

I want you to undertake a comprehensive architectural modernisation of my existing StudyLC website.
Repository: h-mcv/Study_Website
Production website: https://studylc.vercel.app/
StudyLC originally began as a relatively simple website developed through conversations with AI assistants. At the time, keeping almost everything within one large index.html file made sense because I was receiving complete updated HTML files from AI and manually replacing the previous version.
However, the website has grown substantially, and I now use Codex to develop it directly through the GitHub repository.
The original single-file architecture is no longer necessary and has become a significant limitation.
I want to move StudyLC towards a modern, modular, scalable, maintainable architecture based on:
* React.
* TypeScript.
* Vite.
* Reusable components.
* Independent feature modules.
* Centralised services.
* Well-defined application state.
* Shared styling infrastructure.
* Automated testing.
* Proper dependency management.
* Clear developer documentation.
The purpose of this project is to modernise the underlying architecture of StudyLC without unnecessarily changing what the website looks like or how its existing features work.
The first workstream is an architectural migration, not a feature-development project or visual redesign; the later workstreams expand the platform as requested.
The finished website should retain all existing functionality while having a substantially better internal structure.
Do not simplify StudyLC into a smaller application merely to make the migration easier.

### UI — Design and interactive workstream objective and audit requirements

I want you to build a comprehensive, production-quality design system, reusable component library and interactive content rendering infrastructure for my existing StudyLC website.
The website is currently available at https://studylc.vercel.app/ and is developed in the GitHub repository h-mcv/Study_Website.
The visual inspiration for this project is the clean, modern, minimalist interface used by ChatGPT, particularly its interactive in-chat experiences, charts, selection menus, sliders, diagrams, simulations, calculators and educational visualisations.
I particularly like how these experiences:
* Have consistent visual styling.
* Look modern without being unnecessarily decorative.
* Represent complex information clearly.
* Combine text, graphics and interactive controls naturally.
* Respond immediately when the user changes a setting.
* Use subtle borders, rounded corners and restrained colours.
* Adapt naturally to light and dark mode.
* Feel like integrated parts of the interface rather than embedded third-party websites.
* Allow users to interact with information rather than simply reading it.
I want StudyLC to develop its own equivalent infrastructure.
Do not attempt to access or copy proprietary ChatGPT source code. Recreate the general visual principles and functionality using standard web technologies and appropriate publicly available libraries.
This project should establish three permanent systems:
1. StudyLC Design System: Shared visual styling and design rules.
2. StudyLC UI: A comprehensive library of 50 reusable component families.
3. StudyLC Interactive: A secure rendering system that allows the website and its AI assistant, Sparky, to create interactive educational experiences by combining those components.
This is not simply a visual redesign. It is an investment in the long-term infrastructure of the website.

2. Inspect the existing website before implementation
Before making changes, thoroughly inspect the current repository and determine:
* The active production branch and deployment configuration.
* The current HTML, CSS and JavaScript architecture.
* How the existing page rendering system works.
* Existing reusable components and styling.
* How light and dark mode currently work.
* How desktop and mobile layouts differ.
* How the mobile PWA works.
* How the existing service worker caches files.
* How Supabase authentication and data storage work.
* How Sparky generates, receives and displays AI responses.
* How flashcards, testing, spaced repetition, course specifications, study planning, exam papers and insights work.
* Which external libraries are already installed or loaded.
* Which components already exist and could be improved or incorporated rather than rebuilt.
* Any Content Security Policy restrictions.
* Existing public routes and SEO infrastructure.
Use the current repository as the source of truth. Do not rely on assumptions about older versions of the website.
Preserve all existing user data and functionality.
The website has historically used a predominantly single-page HTML, CSS and JavaScript architecture. Use the React, TypeScript and Vite architecture required by the master roadmap after the parity migration; do not introduce an additional framework migration simply to implement this UI system.
Keep the main application compatible with its existing rendering and deployment system.
If dedicated shared component files are necessary, ensure that they are genuinely integrated into the application, correctly loaded on every relevant route, compatible with the service worker and included in production deployments.
Do not introduce a complicated compressed-file loading system or unnecessary build infrastructure beyond the approved Vite foundation.

### EDU — Educational expansion workstream objective

Act as a senior full-stack software engineer, product designer, educational technology specialist, data architect, accessibility specialist and search engine optimisation specialist.
Your task is to substantially expand and improve my existing Irish secondary-school educational platform, StudyLC and StudyJC.
Do not approach this project as simply adding a collection of new tools to a website.
The objective is to transform the website into an exceptionally comprehensive, intelligent, interconnected learning platform that helps Irish students with virtually every aspect of preparing for the Leaving Certificate and Junior Cycle.
The platform should help students:
* Understand what they need to learn.
* Determine what they already know.
* Identify weaknesses in their knowledge.
* Decide what to study.
* Organise their study time.
* Learn new information.
* Understand difficult concepts.
* Practise recalling information.
* Complete real examination questions.
* Receive useful feedback.
* Learn from their mistakes.
* Prepare for oral and listening examinations.
* Manage coursework and projects.
* Understand their likely academic progress.
* Explore college and career opportunities.
* Prepare effectively for examinations.
* Develop better study habits.
The website should also attract students through Google and other discovery platforms using genuinely useful, publicly accessible educational resources.
The finished product should feel like a cohesive, professionally designed educational operating system rather than a random collection of calculators, flashcards and AI features.
Implement the functionality described in this document. Do not merely produce a proposal, mock-up or implementation plan.



# I — AUDIT, SAFETY, PRODUCT PHILOSOPHY AND PLATFORM FOUNDATIONS

## ARCH-1 — FUNDAMENTAL REQUIREMENTS

2. Preserve everything that currently works
The most important requirement is functional parity with the existing website.
The current production application is the reference implementation.
Every existing feature, including minor functionality, settings, interactions, data formats and edge cases, must be accounted for during migration.
Preserve, wherever applicable:
* Existing page layouts.
* Existing visual appearance.
* Existing colour schemes.
* Existing dark mode.
* Existing navigation.
* Existing animations.
* Existing user workflows.
* Existing account functionality.
* Existing database connections.
* Existing user preferences.
* Existing keyboard shortcuts.
* Existing mobile functionality.
* Existing public URLs.
* Existing SEO metadata.
* Existing integrations.
* Existing offline functionality.
* Existing AI functionality.
* Existing data recovery functionality.
Do not remove a feature because it is difficult to migrate.
Do not replace sophisticated existing functionality with a simplified implementation.
Do not create placeholder pages or buttons that appear functional but are not.
Do not redesign the website according to your own preferences.
If you discover existing bugs, distinguish them from migration-related bugs. Document them and fix them where the fix is clearly understood, low-risk and compatible with the migration.
The user-facing application should feel fundamentally like the same StudyLC website after migration.
3. Protect existing user data
StudyLC already contains valuable user-generated data.
Data preservation is a critical, non-negotiable requirement.
Preserve:
* User accounts.
* Authentication identities.
* Flashcard decks.
* Individual flashcards.
* Flashcard IDs.
* Deck IDs.
* Flashcard sections.
* Flashcard attachments.
* Audio recordings.
* Images.
* Graphs and drawings.
* Flashcard drafts.
* Community flashcards.
* Private/public sharing preferences.
* Review histories.
* Spaced repetition scheduling.
* Smart Test progress.
* Saved testing sessions.
* Study planner events.
* Timetables.
* Classes.
* Study tasks.
* Supervised study preferences.
* Course specification data.
* Course specification analysis.
* Insights data.
* User settings.
* AI conversation histories where currently persisted.
* Other existing application data discovered during the audit.
Do not reset, delete or overwrite production data.
Do not introduce a new storage system merely because it would be easier to implement.
Do not change existing database schemas unless genuinely necessary.
If a schema change is necessary:
1. Explain why.
2. Document the compatibility implications.
3. Design a non-destructive migration.
4. Test it using isolated or synthetic data.
5. Provide an appropriate rollback strategy.
6. Obtain approval before applying it to production.
Ensure the new application can read existing data without requiring users to recreate their accounts or manually reimport their content.
Pay particular attention to local storage, IndexedDB, cached data, unsaved drafts and data that may not be stored entirely within Supabase.

## ARCH-2 — REPOSITORY AUDIT

4. Thoroughly inspect the existing repository
Before making architectural changes, perform a comprehensive audit of the actual current repository.
Do not assume the website matches an older version or previous conversation.
Determine:
* The active production branch.
* The current deployment configuration.
* The current Git status.
* Whether uncommitted changes exist.
* The current Vercel project configuration represented in the repository.
* The existing HTML entry points.
* Existing CSS files.
* Existing JavaScript files.
* Existing compressed or dynamically loaded resources.
* Existing service workers.
* Existing PWA manifests.
* Existing public routes.
* Existing mobile routes.
* Existing package management configuration, if any.
* Existing external dependencies.
* Existing Supabase functions and migrations.
* Existing environment variables and their purposes.
* Existing Content Security Policy.
* Existing build and deployment scripts.
* Existing automated tests.
* Existing developer documentation.
Inspect the main index.html thoroughly.
If it is too large to process in one operation, inspect it systematically in sections using local repository tools.
Do not stop the migration simply because the file is large.
Create an architectural map identifying:
* HTML structure.
* CSS definitions.
* Global variables.
* Application state.
* Initialisation functions.
* Render functions.
* Navigation functions.
* Event handlers.
* Feature-specific functions.
* Shared utility functions.
* Supabase integration.
* Authentication.
* Storage mechanisms.
* Synchronisation logic.
* AI request handling.
* AI response handling.
* Timers.
* Background operations.
* Dynamic script loading.
* Third-party integrations.
* Error handling.
* Offline behaviour.
Identify dependencies between features and global variables.
Identify which parts can be extracted directly and which require careful restructuring.
5. Create a complete feature inventory
Create a permanent feature inventory document, such as:
docs/migration/feature-inventory.md
The inventory must include every existing feature discovered during the audit.
For every feature, record:
* Feature name.
* Description.
* Existing source locations.
* Relevant functions.
* Relevant state.
* Data storage locations.
* External dependencies.
* Associated routes.
* Associated UI elements.
* Expected user behaviour.
* Mobile behaviour.
* Migration dependencies.
* Known risks.
* Existing bugs, if discovered.
* Migration status.
* Testing status.
Do not rely solely on the following examples. Discover the complete list from the repository.
Major known feature areas include:
* Dashboard.
* Flashcards.
* Flashcard creation.
* Flashcard editing.
* Flashcard imports.
* Flashcard sharing.
* Community flashcards.
* Flashcard recovery.
* Spaced repetition.
* Smart Test.
* Wordbanks.
* Study planner.
* Calendar.
* Timetable.
* Study tasks.
* Course specifications.
* Learning outcome analysis.
* Insights.
* Exam papers.
* Marking schemes.
* PDF viewing.
* Sparky AI assistant.
* Scientific calculator.
* Other educational calculators and tools.
* Settings.
* Onboarding.
* Authentication.
* Synchronisation.
* Public landing pages.
* Mobile flashcard PWA.
Include features and small interactions that are not listed above.
The feature inventory will be used to verify that functionality is not accidentally lost during migration.

## EDU-A — UNDERSTAND THE EXISTING PLATFORM

2. Initial repository investigation
Before making substantial changes, thoroughly investigate the current repository and working environment.
The project has historically been developed in the Study_Website repository and has operated under several brands, including SpeedyStudy, StudyLC and StudyJC.
Production and public-facing domains include:
* studylc.vercel.app
* studyjc.vercel.app
* speedystudy.vercel.app
Do not assume the names, branches, deployment configuration or file structure in this document are completely up to date. Inspect the actual repository and determine the current state.
Investigate:
* Current branch and production deployment branches.
* Uncommitted changes and ongoing development.
* Existing frontend architecture.
* Current HTML, CSS and JavaScript structure.
* Existing components and shared design system.
* Navigation and routing.
* Public tool URLs.
* Authentication.
* User account management.
* Supabase integration.
* Database schemas.
* Row-level security.
* Edge functions.
* Storage buckets.
* Local storage and offline behaviour.
* State management.
* Cross-device synchronisation.
* Autosave systems.
* Flashcard recovery systems.
* Existing AI infrastructure.
* Analytics infrastructure.
* Service workers.
* Mobile and PWA functionality.
* Exam paper archive.
* Curriculum and specification data.
* Search engine metadata.
* Vercel deployment configuration.
* Existing automated tests.
Inspect the implementation of every relevant feature before deciding to create a replacement.
Produce an internal feature inventory identifying:
1. Fully implemented features.
2. Partially implemented features.
3. Features that exist but are disconnected from other systems.
4. Features requiring improvement.
5. Features genuinely missing.
6. Existing reusable functions and components.
7. Existing data sources.
8. Architectural risks and dependencies.
Use this inventory to guide implementation.
Do not duplicate functionality that already exists.
3. Preserve existing functionality
The website already contains, or has previously contained, functionality including:
* Study planner.
* Timetable.
* Classes.
* Tasks.
* Supervised study management.
* Study sessions.
* Flashcard decks.
* Flashcard groups.
* Smart flashcard tests.
* Spaced repetition.
* Community flashcards.
* Vocabulary wordbanks.
* Music flashcards.
* Audio extracts.
* Graph and whiteboard flashcards.
* Tests and examinations.
* Past papers.
* Marking scheme viewing.
* Saved examination answers.
* Course specification analysis.
* Insights and progress tracking.
* AI study assistant.
* AI maths helper.
* Mathematical input tools.
* CAO planner.
* CAO points calculator.
* Leaving Certificate grade explorer.
* Scientific calculator.
* Quadratic equation solver.
* Simultaneous equation solver.
* Trigonometry solver.
* Statistics calculator.
* SUVAT calculator.
* Chemistry calculator.
* Periodic table.
* Formula book.
* Significant figures calculator.
* Unit converter.
* Translation tool.
* Word counter.
* Games.
* Sparky and its associated systems.
* Mobile functionality.
* Public tool landing pages.
This inventory is not exhaustive.
Do not remove, replace or regress existing functionality simply because you are implementing a new system.
Where an existing feature overlaps with a requirement in this document, extend and improve it rather than introducing a competing version.
Maintain compatibility with existing user data.

## EDU-B — CORE PRODUCT PHILOSOPHY

4. Build capabilities, not isolated tools
This is one of the most important requirements in the entire specification.
Do not build dozens of unrelated mini-applications with duplicated logic, duplicated data and separate interfaces that do not communicate with one another.
Instead, create shared educational capabilities that can be accessed through multiple parts of the website.
For example, a result prediction capability should have:
* A public result predictor page for students arriving from Google.
* An automatic result prediction within a registered user's dashboard.
* Integration with the CAO planner.
* Integration with subject progress.
* Integration with examination results.
* Integration with coursework marks.
* Integration with the study planner.
* Integration with the AI assistant.
* Integration with Insights.
All of these should use the same underlying prediction service.
The public version allows manual input. The integrated version retrieves relevant existing information automatically.
Do not maintain separate prediction implementations for each interface.
Apply this approach to every new feature.
A public tool should generally consist of a public-facing interface around a shared capability, not a second application.
5. Three access modes
Where appropriate, educational capabilities should support three access modes.
Mode A — Public visitor
A visitor arrives directly from Google, another website or an AI assistant.
They can use the relevant tool without creating an account.
They should be able to manually provide the required information and receive a genuinely useful result.
Do not deliberately cripple the tool to force registration.
Public tools should have a clear, unobtrusive introduction to StudyLC or StudyJC.
Mode B — Registered student
A registered user accesses the same capability within the wider website.
Automatically prepopulate relevant information from their existing profile, subjects, timetable, assessment results, flashcard activity, goals and saved work.
Avoid asking for information the website already knows.
Allow results and actions to be saved and used by other systems.
Mode C — Integrated background intelligence
Certain capabilities should also run automatically as part of the wider learning system.
Examples:
* Recalculate predicted grades after an examination result is recorded.
* Recalculate revision priorities after a practice session.
* Update topic mastery after a flashcard test.
* Redistribute study sessions when a deadline changes.
* Identify weaknesses after marking an answer.
* Recommend coursework tasks as a project deadline approaches.
* Update CAO course eligibility when relevant information changes.
Background calculations should be efficient, explainable and triggered by meaningful changes.
Do not make unnecessary AI API requests every time a page renders.
6. The central learning cycle
The complete platform should progressively implement the following cycle:
1. Understand the student's subjects, level, examination year and goals.
2. Map the student's subjects to appropriate curriculum specifications.
3. Collect evidence of the student's current knowledge.
4. Identify weaknesses, uncertainties and upcoming priorities.
5. Recommend what the student should study.
6. Provide the appropriate learning activity.
7. Evaluate the student's performance.
8. Record mistakes and useful observations.
9. Update the student's understanding and progress model.
10. Adapt future study recommendations.
Every major learning feature should contribute to this cycle where appropriate.
The system should distinguish between:
* Time spent studying.
* Content covered.
* Self-reported understanding.
* Memorisation.
* Demonstrated knowledge.
* Application of knowledge.
* Examination performance.
* Retention over time.
Do not treat these as interchangeable measures.

## EDU-C — TECHNICAL ARCHITECTURE

7. Architecture and maintainability
Investigate the existing architecture before deciding how to organise new functionality.
The website historically relied heavily on a very large index.html file.
If the repository has since been migrated towards a more modular architecture, follow the established conventions.
If it still uses a monolithic architecture, follow the mandatory incremental React/TypeScript/Vite migration in the master roadmap before substantial feature expansion.
Do not perform an unnecessary complete rewrite into a different framework after the explicitly required incremental React/TypeScript/Vite migration.
Use the required Vite build system; do not introduce additional build systems or major dependencies solely because you personally prefer them.
Any architectural migration must preserve:
* Existing deployment behaviour.
* Existing public URLs.
* SEO.
* Authentication.
* Mobile functionality.
* Service worker behaviour.
* Existing database access.
* Existing saved student data.
* Existing user interface functionality.
Where possible, separate:
* Data access.
* Educational calculations.
* Curriculum logic.
* Scheduling logic.
* AI request management.
* Validation.
* Application state.
* User interface components.
* Public page rendering.
* Feature-specific presentation.
Use clear interfaces between these systems.
The following is a conceptual organisation, not a mandatory file structure:
* Core application.
* Shared user interface components.
* Data services.
* Curriculum services.
* Assessment services.
* Mastery services.
* Prediction services.
* Revision planning services.
* Examination resources.
* Language learning services.
* Coursework services.
* Career and CAO services.
* Calculator engines.
* Simulation engines.
* AI services.
* Public educational pages.
* Analytics and feature discovery.
Use the actual project architecture when deciding file names and implementation details.
8. Shared services
Create or extend shared services for:
* Student profile.
* Subject configuration.
* Examination cohort.
* Curriculum specifications.
* Assessment components.
* Examination questions.
* Marking schemes.
* Question attempts.
* Flashcard attempts.
* Knowledge mastery.
* Mistakes.
* Revision recommendations.
* Study scheduling.
* Assessment results.
* Grade prediction.
* CAO eligibility.
* Coursework projects.
* Educational simulations.
* AI interactions.
* Public visitor sessions.
* Analytics.
These services should expose consistent interfaces so features can interact without directly manipulating one another's internal state.
Do not allow multiple components to independently overwrite the same user data.
9. Student profile and shared educational data
Extend the existing student profile system to support relevant information such as:
* School stage.
* Examination year.
* Subject list.
* Subject levels.
* Applicable curriculum version.
* Examination component weightings.
* Target grades.
* Target CAO points.
* Current estimated grades.
* Formal assessment results.
* Mock examination results.
* Topic-level evidence.
* Available study time.
* Upcoming examinations.
* Coursework deadlines.
* Revision preferences.
* Completed learning activities.
Information should be entered once wherever possible.
For example, if a student adds Higher Level Physics to their subject list, the syllabus tracker, planner, examination question finder, formula book, assessment predictor and Insights should all recognise that subject.
Do not require separate subject configuration on every page.
10. Curriculum and examination versioning
Ireland is introducing revised subject specifications and assessment structures across different cohorts.
This makes curriculum versioning essential.
The website must not assume that all Leaving Certificate students study the same specification or complete the same assessment components.
Create or extend a curriculum registry that can distinguish:
* Leaving Certificate and Junior Cycle.
* Subject.
* Level.
* Specification version.
* Examination year.
* Topic.
* Subtopic.
* Learning intention or outcome.
* Assessment component.
* Assessment weighting.
* Official source.
* Last verification date.
Use official curriculum and examination sources.
Where information is unavailable, clearly identify it as unavailable rather than generating invented curriculum content or assessment weightings.
Older examination questions should be identified as:
* Relevant to the current specification.
* Partially relevant.
* From an older specification.
* Not yet mapped.
Preserve the usefulness of historical questions without misleading students about their current course.



# II — REACT / TYPESCRIPT / VITE ARCHITECTURE AND EXISTING FEATURE MIGRATION

## ARCH-3 — TARGET TECHNOLOGY STACK

6. Adopt a modern, appropriate frontend stack
The intended target architecture is React, TypeScript and Vite.
Use stable, maintained and mutually compatible versions of the relevant technologies.
Do not install unnecessary dependencies.
Record the reasoning behind significant technology decisions in the architecture documentation.
React
Use React for the main application interface.
Use functional components and modern React patterns.
Use React to manage component rendering, component composition and interface state.
Avoid recreating the previous architecture as one enormous React component.
Do not move the entirety of the existing HTML file into one App.tsx file.
Do not rely on manually rebuilding large sections of HTML through string concatenation.
Use proper component composition.
TypeScript
Use TypeScript throughout newly migrated application code.
Create meaningful type definitions for:
* Users.
* User preferences.
* Subjects.
* Flashcards.
* Flashcard types.
* Decks.
* Deck sections.
* Review histories.
* Spaced repetition state.
* Testing sessions.
* Questions.
* Study tasks.
* Timetable entries.
* Course specifications.
* Learning outcomes.
* Exam papers.
* AI messages.
* API requests and responses.
* Application state.
* Database records.
Use strict TypeScript settings wherever practical.
Enable strict checking for newly migrated modules.
Avoid using any as a shortcut.
Avoid excessive type assertions that conceal real problems.
Do not disable TypeScript errors globally merely to make the build pass.
During gradual migration, temporarily isolate legacy JavaScript where necessary rather than weakening the type safety of the entire new application.
Vite
Use Vite as the frontend development and build system.
Configure:
* Local development.
* Production builds.
* TypeScript support.
* React support.
* Asset handling.
* Environment variables.
* Code splitting.
* Lazy loading.
* Appropriate source maps.
* Development debugging.
* Existing public routes.
* Existing deployment requirements.
Ensure the Vite build produces a complete deployable website.
Do not assume that a successful development server means the production build will work.
Test the actual production build.
Routing
Evaluate React Router or an appropriate equivalent for frontend routing.
Preserve existing public URLs and navigation behaviour.
Support:
* Direct URL visits.
* Browser refreshes.
* Browser back and forward navigation.
* Authentication redirects.
* Public pages.
* Authenticated pages.
* Mobile routes.
* Query parameters.
* Existing hash-based navigation where compatibility requires it.
Do not break existing external links or indexed URLs.
Styling
Use a structured styling architecture.
CSS custom properties should provide shared design tokens for:
* Colours.
* Backgrounds.
* Text.
* Borders.
* Typography.
* Spacing.
* Border radii.
* Shadows.
* Transitions.
* Dark mode.
* Focus states.
Evaluate whether Tailwind CSS would benefit the long-term architecture.
If Tailwind is introduced, introduce it carefully without unnecessarily changing existing visuals or creating conflicts with legacy styles.
Consider shadcn/ui for future reusable components, but do not undertake a comprehensive new component library project as part of this migration.
The priority is architectural modernisation and preservation of existing functionality.
State management
Choose an appropriate state management approach based on the actual application.
Consider:
* Local React component state.
* React context.
* Zustand or an equivalent lightweight state library.
* Dedicated feature stores.
* A server-state library such as TanStack Query, where appropriate.
Do not install all of these indiscriminately.
Separate different categories of state rather than placing everything inside one enormous global store.
Runtime validation
Consider Zod or an appropriate runtime validation library for data boundaries.
Use runtime validation where valuable, especially for:
* Supabase responses.
* Stored user data.
* Imported files.
* AI-generated responses.
* Legacy data formats.
* API responses.
* Persisted application state.
TypeScript alone does not guarantee that data received at runtime is valid.
Testing
Use appropriate testing tools, such as:
* Vitest.
* React Testing Library.
* Playwright.
* ESLint.
* TypeScript type checking.
Choose a coherent testing stack.
Existing backend and hosting
Retain:
* Supabase as the existing backend.
* Vercel as the existing hosting platform.
* Existing Supabase Edge Functions.
* Existing authentication infrastructure.
* Existing API integrations.
Do not migrate the backend to a different provider as part of this project.
Do not introduce Next.js or a different full-stack framework unless there is a compelling, documented requirement that cannot reasonably be addressed by the intended React and Vite architecture.
The default target is React + TypeScript + Vite.

## ARCH-4 — TARGET PROJECT STRUCTURE

7. Establish a modular, feature-oriented architecture
Create a clear and scalable directory structure.
The following is an illustrative target structure. Adapt it based on the actual repository audit.
Study_Website/
│
├── index.html
├── package.json
├── package-lock.json
├── vite.config.ts
├── tsconfig.json
├── eslint.config.js
├── vercel.json
├── AGENTS.md
├── README.md
│
├── src/
│   ├── main.tsx
│   │
│   ├── app/
│   │   ├── App.tsx
│   │   ├── router.tsx
│   │   ├── providers.tsx
│   │   ├── AppShell.tsx
│   │   ├── ErrorBoundary.tsx
│   │   └── navigation/
│   │
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── forms/
│   │   ├── feedback/
│   │   ├── charts/
│   │   └── learning/
│   │
│   ├── features/
│   │   ├── dashboard/
│   │   ├── flashcards/
│   │   ├── smart-test/
│   │   ├── spaced-repetition/
│   │   ├── community/
│   │   ├── wordbank/
│   │   ├── planner/
│   │   ├── timetable/
│   │   ├── exam-papers/
│   │   ├── course-specifications/
│   │   ├── insights/
│   │   ├── sparky/
│   │   ├── study-tools/
│   │   ├── settings/
│   │   ├── onboarding/
│   │   ├── authentication/
│   │   └── mobile/
│   │
│   ├── services/
│   │   ├── supabase/
│   │   ├── authentication/
│   │   ├── storage/
│   │   ├── synchronisation/
│   │   ├── ai/
│   │   ├── network/
│   │   └── offline/
│   │
│   ├── state/
│   │   ├── application/
│   │   ├── user/
│   │   └── persistence/
│   │
│   ├── hooks/
│   ├── types/
│   ├── schemas/
│   ├── utils/
│   ├── constants/
│   ├── config/
│   │
│   ├── styles/
│   │   ├── tokens.css
│   │   ├── themes.css
│   │   ├── typography.css
│   │   ├── global.css
│   │   └── utilities.css
│   │
│   └── assets/
│
├── public/
│   ├── icons/
│   ├── images/
│   ├── robots.txt
│   ├── sitemap.xml
│   └── other-public-assets/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   └── fixtures/
│
├── docs/
│   ├── architecture.md
│   ├── development.md
│   ├── deployment.md
│   ├── data-models.md
│   ├── testing.md
│   └── migration/
│
└── supabase/
    ├── functions/
    └── migrations/
Preserve additional existing directories where necessary.
Do not create empty folders solely to match this example.
The actual architecture should be driven by the application's requirements.
8. Feature module structure
Each substantial feature should have its own clearly defined module.
For example, the flashcard feature might be organised as follows:
features/flashcards/
│
├── components/
│   ├── FlashcardDeckCard.tsx
│   ├── FlashcardLibrary.tsx
│   ├── FlashcardEditor.tsx
│   ├── FlashcardViewer.tsx
│   ├── FlashcardToolbar.tsx
│   └── FlashcardRecoveryDialog.tsx
│
├── pages/
│   └── FlashcardsPage.tsx
│
├── hooks/
│   ├── useFlashcards.ts
│   ├── useFlashcardEditor.ts
│   └── useFlashcardDraft.ts
│
├── services/
│   ├── flashcardRepository.ts
│   ├── flashcardImport.ts
│   ├── flashcardRecovery.ts
│   └── flashcardSharing.ts
│
├── state/
│   └── flashcardStore.ts
│
├── models/
│   ├── flashcard.types.ts
│   └── flashcard.schema.ts
│
├── utils/
│   └── flashcardUtilities.ts
│
└── index.ts
This structure is illustrative.
Keep related code together.
Do not create unnecessary abstraction layers or split trivial functions into dozens of tiny files.
However, avoid files becoming enormous collections of unrelated responsibilities.
The goal is that future coding agents can locate the relevant feature quickly, understand its dependencies and make targeted changes without reading the entire application.

## ARCH-5 — APPLICATION ARCHITECTURE

9. Separate presentation from business logic
One of the main problems with the existing architecture is that interface rendering, calculations, state management, database access and user interactions may be closely coupled.
Separate these concerns.
Presentation layer
React components should primarily handle:
* Displaying information.
* Receiving user input.
* Rendering controls.
* Accessibility.
* Loading states.
* Error states.
* Local interface state.
* Invoking appropriate feature actions.
Feature logic
Feature modules should contain:
* Flashcard review rules.
* Spaced repetition calculations.
* Study scheduling.
* Smart Test progression.
* Import processing.
* Course specification analysis.
* Data transformation.
* Educational calculations.
* Other domain-specific functionality.
Where possible, keep business logic independent of React so it can be tested without rendering a user interface.
Data services
Data services should handle:
* Supabase queries.
* Authentication.
* Persistent storage.
* Synchronisation.
* Network requests.
* API calls.
* Offline persistence.
* Uploads.
* Downloads.
Avoid scattering direct database access throughout unrelated interface components.
Shared utilities
Shared utilities should handle reusable operations such as:
* Date formatting.
* Date calculations.
* Mathematical calculations.
* Input validation.
* Identifiers.
* Data normalisation.
* String formatting.
* File processing.
* Common error handling.
Do not duplicate the same helper functionality across multiple features.
10. Establish clear module boundaries
Define clear rules for how different modules communicate.
As a general principle:
* Shared components should not depend on feature-specific application logic.
* Feature modules may use shared components and services.
* Data services should not depend on interface components.
* Business logic should not directly manipulate unrelated DOM elements.
* Shared utilities should remain independent of feature modules where possible.
* Cross-feature communication should use clearly defined interfaces.
* Avoid circular dependencies.
* Avoid hidden global dependencies.
* Avoid excessive coupling between unrelated features.
Do not simply recreate the existing global JavaScript architecture across multiple files.
The migration should result in genuinely modular code.
11. Replace uncontrolled global state
Inspect all existing global variables and state objects.
Classify them into:
* Temporary interface state.
* Feature-specific state.
* Shared application state.
* Authentication state.
* Server-backed data.
* Persisted local data.
* Cached data.
* Derived data.
* Legacy compatibility state.
Migrate each category appropriately.
Examples:
* Whether a dropdown is open should generally be local component state.
* The selected flashcard in an editor should be feature state.
* The logged-in user's identity should be shared application state.
* Flashcard records stored in Supabase should be treated as persistent data.
* A calculated mastery percentage should normally be derived from its underlying data rather than maintained as an unrelated duplicate value.
Avoid unnecessary duplication of state.
Ensure there is a clearly understood source of truth for each data domain.
Do not create separate competing copies of the same flashcards, decks or study information.
Avoid the risk of stale state overwriting newer information.
12. Establish predictable persistence and synchronisation
Inspect the existing persistence and synchronisation systems thoroughly.
Determine:
* What is stored in Supabase.
* What is stored in local storage.
* What is stored in IndexedDB.
* What is stored in shared JSON structures.
* What is cached.
* What is stored temporarily in memory.
* What is stored in community systems.
* What is stored in external services.
* How data is restored after refreshes.
* How offline changes are synchronised.
* How conflicting updates are resolved.
Preserve existing behaviour and improve architectural clarity.
Where appropriate, establish typed repository interfaces for data access.
Implement safeguards against:
* Accidentally saving undefined data.
* Accidentally saving empty defaults over existing user data.
* Saving before initial data loading is complete.
* Cross-account data leakage.
* Stale asynchronous responses.
* Duplicate writes.
* Lost updates.
* Race conditions.
* Partial synchronisation failures.
* Incorrect conflict resolution.
Do not automatically treat an empty response as confirmation that a user has no data.
Distinguish between:
* Data has not loaded.
* Data is currently loading.
* Data has loaded and is genuinely empty.
* Data failed to load.
* Data is available offline.
* Data is stale.
* Data requires synchronisation.
This distinction is particularly important for flashcards and other valuable user-created information.

## ARCH-6 — REACT COMPONENT ARCHITECTURE

13. Establish reusable interface components
Extract existing repeated interface patterns into reusable React components.
Examples include:
* Buttons.
* Icon buttons.
* Cards.
* Inputs.
* Text areas.
* Dropdowns.
* Checkboxes.
* Switches.
* Tabs.
* Dialogs.
* Popovers.
* Tooltips.
* Loading indicators.
* Empty states.
* Error states.
* Notifications.
* Search fields.
* Progress indicators.
* Navigation elements.
These should initially preserve the appearance and behaviour of existing StudyLC components.
During the parity-only migration, do not turn basic component extraction into the comprehensive design-system project; build that full library in the later UI phases.
The purpose at this stage is to eliminate unnecessary duplication and establish a sound foundation.
Each reusable component should:
* Have meaningful TypeScript properties.
* Support appropriate accessibility.
* Support multiple instances.
* Avoid duplicate IDs.
* Handle disabled states.
* Handle loading states where appropriate.
* Follow shared styling conventions.
* Support dark mode.
* Work on desktop and mobile.
* Clean up resources when unmounted.
Do not introduce a single enormous generic component responsible for every interface element.
14. Replace manual HTML rendering
Identify existing code that constructs HTML through:
* Template literals.
* String concatenation.
* Large innerHTML assignments.
* Manual element replacement.
* Inline event handler strings.
* Global render functions.
Gradually replace these patterns with React components.
Use proper event handlers.
Use stable keys for dynamic lists.
Use React state and appropriate derived values for interface updates.
Avoid manipulating React-controlled DOM directly except where required for a well-contained third-party integration.
Where existing functionality uses Canvas, SVG, PDF viewers, media players or other imperative APIs, encapsulate them in appropriate React wrappers rather than forcing everything into purely declarative rendering.
Ensure React and legacy code never attempt to control the same DOM subtree simultaneously.
15. Handle component lifecycle correctly
When migrating code involving:
* Timers.
* Intervals.
* Event listeners.
* Observers.
* Network requests.
* Audio players.
* PDF viewers.
* Chart libraries.
* Canvas rendering.
* Animations.
* Keyboard shortcuts.
* Service-worker communication.
Ensure proper initialisation and cleanup.
Avoid duplicated event listeners.
Avoid duplicated background timers.
Avoid memory leaks.
Avoid restarting audio or unnecessarily reinitialising components when unrelated state changes.
Ensure asynchronous operations do not update components that have already been removed.
Use appropriate request cancellation or stale-response handling where applicable.
Test React development behaviour, including repeated mounting, to ensure side effects remain safe.

## ARCH-7 — MIGRATE ALL EXISTING FEATURES

16. Flashcards
The flashcard system is one of the most important parts of StudyLC.
Inspect and migrate all existing flashcard functionality, including any features not explicitly listed here.
Preserve:
* Deck creation.
* Deck editing.
* Deck deletion.
* Individual card creation.
* Card editing.
* Card deletion.
* Card ordering.
* Card insertion.
* Deck sections.
* Subject categorisation.
* Manual creation.
* Image-based cards.
* Pasted content.
* AI-generated flashcards.
* Magic Notes.
* Information-photo imports.
* Quizlet imports.
* Graph cards.
* Diagram cards.
* Audio cards.
* Music cards.
* Whole-piece music analysis.
* Music extracts.
* Custom audio playback.
* Audio cropping.
* Existing card types.
* Existing card metadata.
* Flip-through mode.
* Test mode.
* Search.
* Filtering.
* Community sharing.
* Private deck settings.
* Community deck management.
* Recovery mechanisms.
* Draft management.
* Existing synchronisation.
* Mobile functionality.
Use the actual current implementation as the complete feature reference.
Flashcard data integrity
Preserve existing flashcard and deck IDs.
Do not regenerate IDs for existing records merely because the data has been loaded into a new architecture.
Preserve associations between:
* Decks and cards.
* Decks and sections.
* Cards and review history.
* Cards and media.
* Personal decks and community copies.
* Cards and testing history.
Ensure the new application can load older valid flashcard records.
Validate malformed records without automatically deleting them.
Do not allow a malformed deck to crash the entire flashcard library.
Where data is incomplete or inconsistent, provide safe handling and preserve recoverable information.
Draft protection
StudyLC has previously experienced issues involving accidentally closed flashcard editors and apparently missing flashcards.
Make draft protection a migration priority.
Preserve or improve existing draft recovery mechanisms.
Ensure unsaved work is protected when:
* A dialog is closed accidentally.
* The user navigates backwards.
* The user refreshes the page.
* A browser swipe gesture occurs.
* The application crashes.
* The network connection fails.
* The editor is unmounted.
* The application updates.
Use appropriate draft persistence.
Provide safe recovery behaviour.
Do not silently discard unsaved work.
Flashcard recovery
Inspect existing flashcard scanning and recovery functionality.
Preserve the ability to identify and recover cards or decks from existing legitimate storage locations.
Do not assume the current personal flashcard collection is the only possible source of recoverable data.
Account for community copies, drafts, local storage and other recovery sources discovered during the audit.
Do not introduce automatic merging logic that could overwrite newer data with older data.
Where conflicts cannot be safely resolved, preserve the available versions and require an appropriate recovery decision.
17. Spaced repetition and Smart Test
Preserve the existing intelligent testing and spaced repetition system.
Do not create a second competing testing system.
Preserve:
* Existing review scheduling.
* Card difficulty.
* Review intervals.
* Historical performance.
* Weak-topic information.
* Deck-specific testing.
* Subject-specific testing.
* All-subject testing.
* Continuous question feeds.
* Save, stop and resume behaviour.
* AI-generated questions.
* AI marking.
* Multiple-choice questions.
* Short-answer questions.
* Graph drawing.
* Diagram labelling.
* Music questions.
* Existing supported question types.
* Feedback and explanations.
* Existing review history.
* Cross-device synchronisation.
Inspect the actual scheduling algorithms.
Extract them into testable TypeScript modules while preserving their behaviour.
Create regression tests that compare the existing and migrated scheduling logic for representative inputs.
Do not replace an existing algorithm with a different algorithm merely because the new one is easier to implement.
Separate:
* Question presentation.
* Question generation.
* Answer marking.
* Review scheduling.
* Session progression.
* Persistence.
18. Study planner and timetable
Preserve all existing scheduling and planning functionality.
Inspect and migrate:
* Calendar views.
* Timetable views.
* Classes.
* Study sessions.
* Supervised study.
* Self-directed study.
* Time blocks.
* Task lists.
* Time estimates.
* Time cushions.
* Recurring events.
* Deadlines.
* Schedule generation.
* Subject assignment.
* Timetable photo imports.
* Existing AI-assisted planning.
* Existing drag-and-drop functionality.
* Existing user preferences.
Extract scheduling calculations into independent, testable modules.
Handle dates and time zones consistently.
Ensure recurring events, local times and daylight-saving transitions are handled appropriately.
Do not lose or duplicate existing scheduled items.
Preserve the distinction between different study and event types.
19. Sparky AI assistant
Inspect and migrate the entire existing AI assistant.
Preserve:
* Conversation interface.
* Existing system instructions.
* AI request handling.
* Response streaming.
* Message rendering.
* Conversation history.
* Context handling.
* Existing model selection.
* Existing tools.
* Existing actions.
* Study-related contextual information.
* Existing AI-assisted flashcard functions.
* Existing AI-assisted planning.
* Error handling.
* Usage restrictions.
* Authentication requirements.
Separate AI responsibilities into appropriate modules.
For example:
* Chat interface.
* Message renderer.
* Conversation state.
* AI request service.
* Streaming response parser.
* Context builder.
* Tool or action handler.
* Error handling.
Preserve existing Supabase Edge Function integrations.
Ensure privileged operations remain appropriately authorised.
Do not expose secret API credentials to the browser.
Do not introduce a new AI provider or replace existing AI models unless required for compatibility and explicitly documented.
Do not build the proposed new interactive AI component system during the parity-only migration phases; implement it in the later StudyLC Interactive phase of this master programme.
However, structure the new message renderer and AI services so that additional response types can be introduced cleanly in the future.
20. Exam papers and marking schemes
Preserve the existing exam paper library and associated functionality.
Inspect and migrate:
* Exam paper loading.
* Subject filtering.
* Year filtering.
* Level filtering.
* Search.
* Paper metadata.
* Marking scheme matching.
* Paper opening.
* Marking scheme opening.
* Existing split-screen behaviour.
* PDF viewing.
* Scroll position preservation.
* Existing answer-box functionality.
* Existing annotation functionality.
* Existing external exam-paper repository integrations.
* Cached metadata.
* Loading and error handling.
Pay particular attention to preserving PDF viewer state.
Do not unnecessarily reload PDFs when unrelated application state changes.
Encapsulate any existing PDF libraries in appropriate React components.
Preserve existing direct links and public routes where applicable.
21. Course specifications
Preserve the existing course specification infrastructure.
Inspect and migrate:
* Course specification importing.
* Course specification analysis.
* Existing specification documents.
* Learning outcomes.
* Learning intentions.
* AI-generated subpoints.
* Topic coverage.
* Flashcard integration.
* Insights integration.
* Existing Supabase caching.
* Existing Edge Functions.
* Existing subject mappings.
Ensure the migrated feature is genuinely integrated and functional.
Do not leave it dependent on broken or unnecessary dynamic-loading mechanisms.
Preserve existing cached analyses where possible.
22. Insights and analytics
Preserve all current insights and analytics functionality.
Inspect and migrate:
* Study time statistics.
* Flashcard statistics.
* Review history.
* Mastery calculations.
* Weak-topic analysis.
* Subject comparisons.
* Testing performance.
* Course specification coverage.
* Existing charts.
* Existing filtering.
* Existing date ranges.
* Existing metrics.
Extract analytics calculations into testable functions.
Ensure metrics remain consistent with existing data definitions.
Do not replace missing data with invented statistics.
Do not silently redefine existing performance metrics.
If an existing metric is found to be incorrect, document the issue and the proposed correction.
23. Community features
Preserve all existing community functionality.
Inspect and migrate:
* Community deck browsing.
* Community search.
* Sharing.
* Publishing.
* Private/public controls.
* User-owned shared cards.
* Community deck imports.
* Existing ownership rules.
* Community synchronisation.
* Existing deletion behaviour.
* Existing recovery functionality.
Preserve permissions and privacy.
Do not automatically publish private user content.
Do not expose community editing functions to unauthorised users.
24. Wordbanks and other educational features
Inspect all existing wordbank functionality and other smaller educational tools.
Preserve:
* Existing word entries.
* Definitions.
* Synonyms.
* Translations.
* Imports.
* Editing.
* Subject or language categorisation.
* Testing integration.
* Existing flashcard integration.
* Existing storage.
Apply the same modular approach to every other existing feature.
Do not neglect smaller features because the major application sections are more visible.
25. Public calculators and study tools
Migrate all existing public calculators and educational tools.
Preserve:
* Scientific calculator functionality.
* Existing calculator layouts.
* Keyboard input.
* Existing mathematical functions.
* Existing calculator modes.
* Existing public tool URLs.
* Existing SEO content.
* Existing authentication bypass behaviour.
* Existing sign-up invitations.
* Other educational tools discovered during the audit.
Where a public tool does not require the authenticated application, ensure it does not unnecessarily load large parts of it.
Keep public tools fast and independently accessible.
26. Authentication, settings and onboarding
Preserve all existing authentication and account behaviour.
Inspect and migrate:
* Account creation.
* Login.
* Logout.
* OAuth.
* Authentication callbacks.
* Session restoration.
* User preferences.
* Onboarding.
* Existing account settings.
* Subject preferences.
* Theme preferences.
* Mobile-specific onboarding behaviour.
* Existing account-related actions.
Ensure that authentication loading states cannot accidentally trigger destructive default-data initialisation.
Use one coherent authentication service.
Avoid creating competing authentication clients that interfere with each other.
Preserve existing authentication redirect URLs and session compatibility.
27. Remaining functionality
The preceding feature list is not exhaustive.
Use the repository audit to identify and migrate every other existing feature, including:
* Small contextual menus.
* Keyboard shortcuts.
* Existing modal interactions.
* Media playback.
* Data export and import.
* User notifications.
* Existing accessibility functionality.
* Existing third-party integrations.
* Experimental features that are intentionally available.
* Other tools, controls and settings.
Record all discovered functionality in the feature inventory.

## ARCH-8 — MOBILE AND PWA

28. Preserve the existing mobile application
StudyLC and StudyJC have an existing or intended mobile-specific experience; verify the actual implementation and domain coverage.
Inspect the current /mobile/ route and its architecture.
Preserve its intended functionality and appearance.
Do not automatically turn the mobile route into a complete copy of the desktop interface.
Where the existing mobile experience is deliberately flashcard-focused, preserve that focus.
Preserve:
* Mobile authentication.
* Mobile deck browsing.
* Mobile flip-through.
* Mobile testing.
* Existing mobile question types.
* Existing mobile audio playback.
* Cross-device synchronisation.
* Mobile-specific navigation behaviour.
* Existing onboarding rules.
* Existing PWA installation behaviour.
Use shared feature logic and reusable components between desktop and mobile wherever appropriate.
Avoid maintaining completely independent copies of core flashcard and testing logic.
However, allow desktop and mobile to have distinct presentation components when their interfaces intentionally differ.
29. Service worker and offline behaviour
Thoroughly inspect existing service workers.
StudyLC has previously experienced caching problems and situations where newly deployed features did not appear correctly.
Design a reliable service-worker strategy compatible with Vite and the new architecture.
Ensure:
* Correct asset caching.
* Appropriate cache versioning.
* Safe handling of hashed build assets.
* Reliable application updates.
* Compatible HTML and JavaScript versions.
* Appropriate offline behaviour.
* Correct response cloning.
* Safe cache cleanup.
* Preservation of offline user data.
* Preservation of unsynchronised drafts.
* Appropriate navigation fallbacks.
Evaluate a maintained PWA solution or Workbox where appropriate.
Do not blindly replace the existing service worker without understanding its functionality.
Ensure old installed versions can transition safely to the new version.
Do not clear all local storage or IndexedDB as a general solution to caching problems.
Avoid caching sensitive authenticated API responses unless explicitly required and safely isolated.
Test the upgrade from the existing production architecture to the new architecture.

## ARCH-9 — STYLING AND VISUAL PARITY

30. Preserve the existing visual appearance
The purpose of this migration is not to redesign StudyLC.
Before migrating significant interface sections, capture reference screenshots where practical.
Record:
* Desktop layouts.
* Mobile layouts.
* Light mode.
* Dark mode.
* Dialogs.
* Navigation.
* Important interactive states.
* Loading states.
* Relevant responsive layouts.
Use these as visual regression references.
The migrated application should retain its existing general appearance.
Preserve intentional:
* Colours.
* Fonts.
* Spacing.
* Icons.
* Layouts.
* Card designs.
* Button designs.
* Subject colours.
* Animations.
* Navigation styles.
* Mobile layouts.
Do not introduce a completely different aesthetic merely because a new component library offers different default styling.
31. Extract shared styling
Extract existing styling into a maintainable structure.
Consolidate repeated styling where doing so does not change behaviour.
Use shared CSS variables for common visual properties.
Separate:
* Global styles.
* Theme variables.
* Shared component styles.
* Feature-specific styles.
* Responsive styles.
* Utility styles.
Consider CSS modules or another suitable scoping approach for feature-specific styling.
Avoid CSS selectors that unintentionally affect unrelated features.
Avoid excessive use of !important.
Avoid duplicate rules and uncontrolled global styles.
Create a foundation suitable for the comprehensive design system that will be built in the later UI phases of this same programme.

## ARCH-10 — PUBLIC ROUTES AND SEO

32. Preserve search engine visibility
StudyLC has existing public routes and SEO infrastructure.
Preserving this is essential.
Inspect and maintain:
* The main landing page.
* Public study tool routes.
* Existing indexed URLs.
* Canonical URLs.
* Page titles.
* Meta descriptions.
* Open Graph metadata.
* Structured data.
* Favicon.
* Brand assets.
* Sitemap.
* Robots directives.
* Google Search Console verification.
* Existing search engine verification tags or files.
* Existing redirects.
* Existing public explanatory content.
Do not replace every public page with an identical empty HTML shell that requires JavaScript before meaningful content is available.
33. Public page rendering strategy
Use an appropriate public page strategy within the React and Vite architecture.
Potential approaches include:
* Static HTML entry points.
* Vite multi-page application configuration.
* Build-time pre-rendering.
* Static generation of public content.
Choose the approach that best preserves existing routes, metadata and search visibility.
Authenticated study application pages can use client-side rendering where appropriate.
Public educational pages should expose meaningful HTML and metadata to search engines.
Ensure public calculator pages remain usable without logging in.
Do not expose authenticated user information through pre-rendered pages.
34. Preserve URL compatibility
Inventory all existing routes.
Preserve paths such as /study, /mobile/, /scientific-calculator and all other routes discovered during the audit.
Do not assume proposed new route names already exist.
Test:
* Direct navigation.
* Refreshing the page.
* Opening links in new tabs.
* Browser back and forward navigation.
* Vercel rewrites.
* Authentication redirects.
* Existing query parameters.
* Canonical URLs.
* Static asset requests.
* Service-worker routes.
Where a URL genuinely must change, document the reason and implement an appropriate redirect.
Prefer retaining existing URLs.

## ARCH-14 — MIGRATION STRATEGY

**Workstream sequencing note:** Use the following detailed checkpoints within the governing master phase sequence in §0.6. They are not independent instructions to restart the project or introduce a competing architecture.

46. Use an incremental migration approach
Do not perform an uncontrolled rewrite of the entire application.
Use an incremental migration approach in which the legacy implementation remains available until equivalent replacement functionality has been verified.
The intended final result is a properly modernised React application, not a permanent mixture of unrelated old and new systems.
Temporary compatibility layers are acceptable where necessary.
Document every compatibility layer and when it can be removed.
Avoid creating two independent applications that both attempt to own the same persistent data or interface state.
Where legacy and React sections coexist, establish explicit boundaries for:
* DOM ownership.
* Navigation.
* Authentication.
* Application state.
* Data writes.
* Event handling.
* Resource initialisation.
* Resource cleanup.
47. Phase 1 — Audit and migration baseline
Complete:
* Repository audit.
* Feature inventory.
* Dependency map.
* Data inventory.
* Route inventory.
* Visual references.
* Existing behaviour documentation.
* Known bug documentation.
* Migration risk assessment.
* Regression testing foundation.
Create a durable migration plan in the repository.
Identify complex feature dependencies before attempting to extract them.
48. Phase 2 — Establish the new application foundation
Introduce:
* Package management.
* Vite.
* React.
* TypeScript.
* Linting.
* Automated testing.
* Environment configuration.
* Initial application structure.
* Basic routing infrastructure.
* Shared styling foundation.
Ensure the existing production application remains intact.
Create a working development or preview environment.
Do not immediately redirect all users to an unfinished replacement application.
49. Phase 3 — Extract shared logic and services
Extract and type:
* Supabase access.
* Authentication.
* Storage.
* Synchronisation.
* Network requests.
* AI requests.
* Shared utilities.
* Existing business logic.
* Data validation.
* Existing persistence formats.
Where safe, initially allow legacy and migrated interface sections to use the same validated underlying functionality.
Do not create competing persistence implementations.
Test extracted logic against existing behaviour.
50. Phase 4 — Establish reusable React infrastructure
Implement:
* Main application shell.
* Navigation.
* Routing.
* Error boundaries.
* Shared providers.
* Theme handling.
* Reusable existing UI patterns.
* Loading and error states.
* Feature module boundaries.
* Appropriate state management.
Preserve existing appearance.
51. Phase 5 — Migrate lower-risk features
Begin with features that are relatively isolated and have fewer complex dependencies.
Determine the exact order from the audit.
Potential candidates include:
* Public calculators.
* Settings sections.
* Simple tools.
* Isolated informational pages.
* Other self-contained functionality.
Use these features to validate the architecture and migration process before tackling more complicated areas.
52. Phase 6 — Migrate complex features
Migrate the major application features in an order determined by their dependencies.
Likely areas include:
* Flashcards.
* Spaced repetition.
* Smart Test.
* Planner.
* Timetable.
* Community.
* Course specifications.
* Insights.
* Exam papers.
* Sparky.
Migrate each feature as a coherent unit where possible.
Do not mark a feature as migrated until:
* Its existing functionality is accounted for.
* Its data remains compatible.
* Its important interactions work.
* Its relevant tests pass.
* Its desktop behaviour is verified.
* Its mobile behaviour is verified where applicable.
Do not remove the corresponding legacy code until its replacement has passed appropriate verification.
53. Phase 7 — Mobile, PWA and public routes
Complete:
* Mobile route migration.
* Shared desktop/mobile business logic.
* PWA integration.
* Service-worker migration.
* Offline behaviour.
* Public route compatibility.
* SEO verification.
* Authentication callback compatibility.
* Production routing configuration.
Test installed-app update behaviour where practical.
54. Phase 8 — Full application verification
Verify the entire migrated application.
Complete:
* Feature inventory comparison.
* Automated testing.
* Manual browser testing.
* Data compatibility verification.
* Visual parity checks.
* Security review.
* Performance comparison.
* Mobile verification.
* Public route verification.
* SEO verification.
* Production build verification.
Document anything that cannot be verified.
Do not claim complete parity without supporting evidence.
55. Phase 9 — Controlled production preparation
Prepare the new architecture for production.
Provide:
* Deployment instructions.
* Vercel configuration changes.
* Environment variable requirements.
* Build settings.
* Preview deployment information where available.
* Database compatibility information.
* Service-worker transition details.
* Rollback instructions.
* Known limitations.
Do not switch the production branch or deploy the migration to production without approval.
56. Phase 10 — Legacy cleanup
Only remove obsolete legacy code when its replacement has been verified.
Preserve an appropriate Git reference to the original implementation.
Remove:
* Unused legacy rendering functions.
* Obsolete global state.
* Temporary compatibility wrappers.
* Unused styles.
* Duplicate business logic.
* Unused dependencies.
* Obsolete dynamically loaded resources.
* Temporary migration infrastructure.
Do not delete assets or files that are still used by public routes, mobile functionality, recovery mechanisms or existing integrations.
The final goal is a clean architecture rather than an indefinitely expanding legacy compatibility layer.

## ARCH-17 — LONG-TERM MAINTAINABILITY

62. Design for future development
The architecture must make future development easier for both human developers and AI coding assistants.
A future request to fix the flashcard editor should not require reading the entire website source code.
A future request to change a calculator should not require modifying the authentication system.
A future request to update shared button styling should not require changing hundreds of unrelated functions.
A future request to add a new public tool should have a clear development path.
A future request to extend Sparky should have a clear interface for integrating new message types and functionality.
Design the system so that features can evolve independently.
63. Avoid overengineering
Although the goal is a modern architecture, do not introduce unnecessary complexity.
Do not:
* Split the website into microservices.
* Introduce multiple competing frontend frameworks.
* Introduce a monorepo management system without a meaningful reason.
* Add a complex enterprise abstraction for simple functionality.
* Install numerous libraries that solve the same problem.
* Build generic abstractions before there is a genuine reuse requirement.
* Create excessive layers between components and business logic.
* Rewrite working backend functionality unnecessarily.
* Introduce complex global state management for local interface state.
* Add thousands of trivial files solely to demonstrate modularity.
Prefer a practical, coherent architecture appropriate for the actual scale of StudyLC.
The system should be easier to understand after migration, not more difficult.

## ARCH-19 — SCOPE RESTRICTIONS

**Phase-specific scope:** These restrictions govern the parity migration only. The later master phases expressly authorise the component library, interactive AI and educational capabilities specified in this document.

65. Keep this project focused
This subsection governs only the architecture/parity workstream of StudyLC and StudyJC (master phases 00–04). The remaining master programme expressly includes the full design system, interactive renderer and educational expansion.
During the parity-only phases, do not simultaneously undertake unrelated feature development.
Do not:
* Build an entirely new comprehensive component library.
* Build dozens of new scientific simulations.
* Introduce a new interactive AI response system.
* Create unrelated new educational tools.
* Redesign the entire interface.
* Replace existing application functionality with a different product concept.
* Change branding unnecessarily.
* Introduce subscriptions or payment systems.
* Change the backend provider.
* Introduce unrelated database redesigns.
* Change AI providers without a clear compatibility requirement.
The purpose is to establish the foundation on which those projects can be developed later.
If a small reusable component is needed to migrate existing functionality, implement it appropriately.
If existing code needs to be restructured to make future extensions possible, do so where the architectural benefit is clear.
However, do not expand the project beyond the migration's requirements.



# III — DESIGN SYSTEM, ALL 50 COMPONENT FAMILIES AND DEVELOPER PLAYGROUND

## UI-A — THE STUDYLC DESIGN SYSTEM

3. Establish shared design tokens
Create a centralised set of design tokens using CSS custom properties or an equivalent system compatible with the existing website.
All new components must reference these tokens instead of defining unrelated colours, sizes and styles independently.
Colour system
Use a predominantly neutral colour palette.
Suggested light-mode starting values:
* Main background: #FFFFFF
* Secondary background: #F7F7F8
* Tertiary background: #EFEFF1
* Card background: #FFFFFF
* Primary text: #18181B
* Secondary text: #52525B
* Muted text: #71717A
* Standard border: #E4E4E7
* Strong border: #D4D4D8
* Hover background: #F4F4F5
* Selected background: #E4E4E7
* Default accent: #2563EB
Suggested dark-mode starting values:
* Main background: #212121
* Secondary background: #292929
* Tertiary background: #343434
* Card background: #262626
* Primary text: #ECECEC
* Secondary text: #B4B4B4
* Muted text: #A1A1AA
* Standard border: #3F3F46
* Strong border: #52525B
* Hover background: #303030
* Selected background: #3A3A3A
* Default accent: #60A5FA
These values are starting points, not immutable requirements. Adapt them to the existing StudyLC branding and ensure appropriate contrast.
Define semantic colours for:
* Success
* Warning
* Error
* Information
* Focus
* Selection
* Disabled states
* Chart series
* Positive and negative changes
Use colour sparingly. Do not make every card, heading, button or section brightly coloured.
Avoid unnecessary gradients, oversized shadows, excessive glass effects and decorative coloured backgrounds.
Use subject-specific colours where they provide meaningful information, but maintain a consistent underlying design.
Typography
Use Inter or a high-quality system sans-serif font stack.
Use a consistent typography scale:
* Supporting captions: 12px
* Small interface text: 13px
* Standard interface text: 14px
* Standard reading text: 15–16px
* Component headings: 16–18px
* Section headings: 18–22px
* Page headings: 24–32px
* Large numerical metrics: 28–40px
Use font weights of approximately 400, 500, 600 and 700.
Avoid making every title excessively large or bold.
Use tabular numerals for clocks, timers, numerical metrics, financial figures and changing simulation outputs.
Use consistent line heights and readable text wrapping.
Spacing
Use a spacing system based on multiples of 4px:
* 4px
* 8px
* 12px
* 16px
* 20px
* 24px
* 32px
* 40px
* 48px
* 64px
Avoid arbitrary spacing values unless required for a specific graphical visualisation.
Maintain comfortable spacing without wasting excessive screen space.
Border radius
Create shared radius tokens:
* Extra small: 4px
* Small: 6px
* Medium: 8px
* Large: 12px
* Extra large: 16px
* Full: pill or circular
Use subtle rounded corners rather than making every interface element excessively rounded.
Borders and shadows
Prefer subtle 1px borders to heavy shadows.
Use shadows primarily for floating menus, popovers, dialogs and elevated elements.
Cards should normally be visually separated through borders, spacing or subtle background differences.
Icons
Use Lucide as the primary interface icon library, provided it is compatible with the existing architecture.
Standardise icon sizes:
* Small: 14px
* Default: 16px
* Medium: 20px
* Large: 24px
* Extra large: 32px
Use consistent stroke widths.
Do not mix unrelated icon styles throughout the website.
Do not use emojis as substitutes for standard interface icons unless the emoji itself has educational or user-selected meaning.
Animation
Create shared animation and transition tokens.
Suggested durations:
* Immediate feedback: 100ms
* Standard transition: 150ms
* Menu or popover transition: 180ms
* Expanded content transition: 200ms
* More complex transition: 250ms
Animations should feel smooth and purposeful.
Support prefers-reduced-motion.
Do not animate every element unnecessarily.
Responsive design
Every component must work on:
* Desktop computers.
* Laptops.
* Tablets.
* Mobile phones.
* The existing mobile PWA.
Components must adapt to their available container width rather than assuming a fixed screen size.
Prevent horizontal overflow.
On smaller screens, intelligently stack controls and information.
Use appropriately sized touch targets, generally at least 44px for important touch interactions.

## UI-B — THE 50 REUSABLE COMPONENT FAMILIES

4. General component architecture
Build the following 50 component families.
These must be genuinely reusable components, not 50 unrelated hardcoded demonstrations.
Each component should accept configurable properties, data, labels, values, callbacks and relevant display options.
Every component must:
* Follow the shared design system.
* Support light and dark mode.
* Be responsive.
* Have appropriate accessibility support.
* Support keyboard interaction where relevant.
* Have clear loading, empty, error and disabled states where applicable.
* Be usable independently or inside another component.
* Be capable of being instantiated multiple times on the same page.
* Avoid global variable collisions and duplicate element IDs.
* Properly clean up event listeners and resources when removed.
* Avoid interfering with existing application state.
* Include documentation and working demonstrations.
Where an appropriate mature library already provides the underlying functionality, use it rather than unnecessarily rebuilding complex functionality from scratch.
Wrap third-party libraries in StudyLC components so that the styling and developer interface remain consistent.

CATEGORY 1 — INTERFACE CONTROLS
Component 01 — Buttons and action controls
Build a reusable button system supporting:
* Primary buttons.
* Secondary buttons.
* Outline buttons.
* Ghost buttons.
* Destructive buttons.
* Icon-only buttons.
* Buttons with leading or trailing icons.
* Small, medium and large sizes.
* Full-width buttons.
* Loading buttons.
* Disabled buttons.
* Button groups.
* Split buttons.
Include consistent hover, focus, active and disabled states.
Prevent accidental duplicate submissions when asynchronous actions are running.
Use throughout StudyLC for flashcard actions, saving, editing, exam paper controls, navigation, AI actions and settings.
Component 02 — Text inputs and text areas
Build a complete input system supporting:
* Single-line text.
* Multiline text.
* Numbers.
* Passwords.
* Email addresses.
* Optional prefixes and suffixes.
* Character counts.
* Automatically resizing text areas.
* Input validation.
* Error messages.
* Clear buttons.
* Read-only and disabled states.
Inputs must have associated accessible labels.
Use for flashcard editing, AI prompts, notes, settings, calculator inputs and forms.
Component 03 — Search fields and searchable selectors
Build a search component supporting:
* Instant filtering.
* Debounced search.
* Search suggestions.
* Recent searches.
* Clear buttons.
* Keyboard navigation.
* Highlighted matching text.
* Optional grouped results.
* Empty-result messages.
Support both local filtering and asynchronous search providers.
Use for flashcards, exam papers, course specifications, notes, tools, subjects and community content.
Component 04 — Dropdown menus and select controls
Build a reusable dropdown system supporting:
* Single selection.
* Multiple selection.
* Searchable options.
* Grouped options.
* Icons.
* Option descriptions.
* Disabled options.
* Keyboard navigation.
* Checkmarks for selected options.
* Automatic positioning.
* Closing when clicking outside.
Ensure menus are not incorrectly clipped by parent containers.
Use for subject selection, deck selection, filtering, sorting, exam years, settings and contextual actions.
Component 05 — Segmented controls and tabs
Build segmented selection controls and tab navigation.
Support:
* Two or more options.
* Text labels.
* Icons.
* Icon-and-text options.
* Compact and standard sizes.
* Full-width and content-width layouts.
* Disabled options.
* Smooth selection transitions.
* Scrollable tabs on mobile.
Use for weekly/monthly insights, study modes, flashcard modes, subject filters, graph metrics and settings categories.
Component 06 — Sliders and range controls
Build reusable sliders supporting:
* Minimum and maximum values.
* Step sizes.
* Single values.
* Dual-handle ranges.
* Tick marks.
* Value labels.
* Units.
* Linear and logarithmic scales where appropriate.
* Keyboard controls.
* Immediate value updates.
Use for simulations, calculator settings, study durations, graph parameters, flashcard preferences and visual customisation.
Changing a slider must not require an AI API request.
Component 07 — Checkboxes, radio buttons and switches
Build consistent selection controls supporting:
* Standard checkboxes.
* Indeterminate checkboxes.
* Checkbox groups.
* Radio groups.
* Toggle switches.
* Associated labels and descriptions.
* Disabled states.
* Optional checklist completion styling.
Use for settings, task completion, subject selection, question preferences, filtering and onboarding.
Component 08 — Date and time pickers
Build a reusable date and time selection system supporting:
* Single dates.
* Date ranges.
* Time selection.
* Date-and-time selection.
* Minimum and maximum dates.
* Disabled dates.
* Month and year navigation.
* Today shortcuts.
* Clearable values.
* Keyboard accessibility.
Handle local time zones correctly.
Use for study planning, deadlines, exam dates, reminders and insights filtering.
Component 09 — Colour pickers and visual customisation controls
Build a reusable colour picker supporting:
* Preset palettes.
* Custom hexadecimal values.
* RGB or HSL values.
* Colour swatches.
* Optional opacity.
* Recently selected colours.
* Copying colour values.
* Accessible colour names where possible.
Use for subject colours, whiteboards, graph styling, timetable customisation and design tools.
Component 10 — Popovers, tooltips and contextual menus
Build floating interface components supporting:
* Tooltips.
* Information popovers.
* Contextual action menus.
* Click-triggered and hover-triggered content.
* Automatic placement.
* Viewport collision detection.
* Keyboard dismissal.
* Outside-click dismissal.
* Appropriate focus management.
Use for explaining unfamiliar controls, flashcard actions, graph data points, course specification information and contextual settings.

CATEGORY 2 — LAYOUT AND NAVIGATION
Component 11 — Cards and containers
Build a flexible card system supporting:
* Standard cards.
* Bordered cards.
* Flat cards.
* Interactive cards.
* Selectable cards.
* Cards with headers and footers.
* Cards with action menus.
* Expandable cards.
* Metric cards.
* Media cards.
Cards must be able to contain any other component.
Use throughout the dashboard, flashcards, study tools, AI responses, insights and course specifications.
Component 12 — Responsive grids and flexible layouts
Build a layout system supporting:
* Responsive columns.
* Rows.
* Vertical stacks.
* Horizontal stacks.
* Automatic wrapping.
* Bento-style grids.
* Equal-width and unequal-width columns.
* Nested layouts.
* Configurable gaps.
* Alignment controls.
Use for dashboards, component galleries, subject overviews and interactive AI responses.
Avoid hardcoded layouts that break when placed inside narrow containers.
Component 13 — Accordions and expandable panels
Build expandable content sections supporting:
* Single or multiple expanded sections.
* Nested sections.
* Configurable default states.
* Icons.
* Optional summary information.
* Smooth transitions.
* Keyboard accessibility.
Use for course specifications, learning outcomes, marking schemes, AI explanations, FAQs and advanced settings.
Component 14 — Carousels and media galleries
Build a reusable carousel and gallery system supporting:
* Images.
* Cards.
* Educational diagrams.
* Flashcard previews.
* Horizontal scrolling.
* Previous and next controls.
* Touch swiping.
* Position indicators.
* Optional image enlargement.
* Configurable item widths.
Do not automatically advance content unless explicitly enabled.
Use for community resources, visual learning material, diagrams and public study tools.
Component 15 — Dialogs, modals and drawers
Build a reliable overlay system supporting:
* Confirmation dialogs.
* Form dialogs.
* Large editors.
* Full-screen mobile dialogs.
* Side drawers.
* Bottom sheets.
* Nested overlays where necessary.
* Focus trapping.
* Escape-key handling.
* Scroll locking.
Implement unsaved-change protection.
Do not allow accidental swipe gestures, outside clicks or navigation to destroy unsaved flashcard edits or other user work.
Preserve drafts where appropriate.
Use for flashcard editors, settings, imports, AI generation and confirmation actions.
Component 16 — Navigation and breadcrumbs
Build consistent navigation components supporting:
* Desktop sidebars.
* Collapsible sidebars.
* Mobile navigation.
* Breadcrumbs.
* Section navigation.
* Active-page indicators.
* Nested navigation groups.
* Icon-and-text navigation.
* Back controls.
Integrate with the existing routing system.
Preserve the specialised mobile flashcard experience rather than automatically adding unrelated navigation to it.
Component 17 — Notifications, banners and status messages
Build a notification system supporting:
* Success notifications.
* Error notifications.
* Warning messages.
* Information messages.
* Temporary toast notifications.
* Persistent banners.
* Undo actions.
* Dismissal.
* Optional action buttons.
Avoid overwhelming the user with notifications.
Only display success messages after the underlying operation has genuinely succeeded.
Use for saving, syncing, importing, AI generation, restoring data and application errors.
Component 18 — Loading states, empty states and error states
Build consistent feedback components supporting:
* Skeleton loading.
* Inline loading indicators.
* Progress indicators.
* Empty-state illustrations using simple icons or graphics.
* Retry actions.
* Error details.
* Offline indicators.
* Partial loading.
* Recoverable errors.
Skeletons should approximately match the eventual content layout to reduce layout shifts.
Do not replace an entire page with a spinner when only one section is loading.
Use throughout the website, especially for flashcards, exam papers, course specifications and AI responses.

CATEGORY 3 — DATA VISUALISATION
Component 19 — Line and area charts
Build reusable line and area charts supporting:
* Single and multiple series.
* Time-series data.
* Numerical and categorical axes.
* Tooltips.
* Legends.
* Reference lines.
* Target lines.
* Optional shaded ranges.
* Zooming where useful.
* Missing data.
* Responsive axis labels.
Use for study performance, spaced repetition, mastery, exam results, economic models and scientific data.
Avoid misleading axis scaling.
Component 20 — Bar and column charts
Build bar charts supporting:
* Vertical and horizontal layouts.
* Grouped bars.
* Stacked bars.
* Percentage stacking.
* Positive and negative values.
* Value labels.
* Sorting.
* Tooltips.
* Interactive legends.
Use for study time by subject, topic performance, question counts, exam analysis and comparisons.
Component 21 — Pie and doughnut charts
Build proportion charts supporting:
* Pie charts.
* Doughnut charts.
* Centre labels.
* Percentage labels.
* Legends.
* Tooltips.
* Interactive segment selection.
Handle zero values and empty datasets correctly.
Do not use pie charts for datasets where proportions are inappropriate or where too many categories make the chart unreadable.
Use for time allocation, subject distributions and question-type breakdowns.
Component 22 — Scatter plots and bubble charts
Build scatter visualisations supporting:
* Numerical x and y axes.
* Multiple groups.
* Configurable point sizes.
* Bubble sizes.
* Trend lines.
* Point labels.
* Tooltips.
* Zooming and panning.
* Optional correlation calculations.
Use for experimental physics data, mathematical statistics, economics and study performance relationships.
Do not imply causation from correlation.
Component 23 — Heatmaps and activity calendars
Build heatmaps supporting:
* Calendar-style activity grids.
* Weekly and monthly activity.
* Matrix-style heatmaps.
* Configurable intensity scales.
* Tooltips.
* Date selection.
* Legends.
* Missing-data indicators.
Use for revision activity, flashcard reviews, topic weaknesses, exam frequency and learning outcome coverage.
Component 24 — Radar charts
Build radar charts supporting:
* Multiple dimensions.
* Multiple datasets.
* Previous-versus-current comparisons.
* Configurable scales.
* Tooltips.
* Legends.
* Accessible accompanying numerical data.
Use for subject mastery, topic coverage, skill profiles and study-method comparisons.
Component 25 — Treemaps and hierarchical data visualisations
Build treemaps supporting:
* Proportional rectangular areas.
* Nested categories.
* Hierarchical data.
* Labels.
* Tooltips.
* Drill-down.
* Configurable colour scales.
Use for subject distributions, curriculum structure, topic coverage and study-time allocation.
Component 26 — Sankey and flow visualisations
Build Sankey diagrams supporting:
* Source and destination nodes.
* Weighted connections.
* Multiple stages.
* Tooltips.
* Highlighting related connections.
* Responsive layouts.
* Clear numerical labels.
Use for study-time allocation, learning pathways, economic flows, energy transfers and other educational processes.
Component 27 — Progress indicators and numerical metrics
Build a family of numerical display components supporting:
* Linear progress bars.
* Circular progress indicators.
* Completion rings.
* Percentage metrics.
* Large numerical values.
* Trend indicators.
* Comparison values.
* Target progress.
* Compact sparklines.
* Multi-stage progress.
Use for flashcard mastery, study goals, course specification completion, exam preparation and dashboard summaries.
Avoid presenting estimated metrics as precise measured facts.
Component 28 — Interactive data tables and spreadsheets
Build reusable data tables supporting:
* Sorting.
* Filtering.
* Search.
* Pagination.
* Sticky headers.
* Responsive layouts.
* Editable cells where enabled.
* Numerical formatting.
* Calculated columns.
* Row selection.
* CSV export.
* Totals and averages.
* Accessible keyboard navigation.
Use for exam results, flashcard statistics, question banks, experimental data, study schedules and mathematical exercises.
Support small spreadsheet-like educational experiences without attempting to recreate an entire spreadsheet application.
Component 29 — Statistical and distribution charts
Build statistical visualisations supporting:
* Histograms.
* Frequency distributions.
* Box plots.
* Normal distribution curves.
* Percentiles.
* Mean and median markers.
* Standard deviation ranges.
* Configurable histogram bins.
* Probability shading.
Use for mathematics, probability, experimental results and exam performance analysis.
Ensure statistical calculations are correct and clearly identify the underlying assumptions.

CATEGORY 4 — DIAGRAMS AND PLANNING
Component 30 — Flowcharts and decision trees
Build a reusable flowchart renderer supporting:
* Process nodes.
* Decision nodes.
* Start and end nodes.
* Labelled connections.
* Branching paths.
* Directional arrows.
* Automatic layout.
* Horizontal and vertical orientations.
* Expandable explanations.
* Optional interactive highlighting.
Use for scientific processes, economics, algorithms, revision strategies and AI explanations.
Consider Mermaid or a suitable graph-layout library for underlying rendering.
Component 31 — Mind maps and concept maps
Build a mind-map component supporting:
* Central concepts.
* Branches.
* Sub-branches.
* Collapsible nodes.
* Node selection.
* Related concepts.
* Optional cross-connections.
* Zooming and panning.
* Automatic layout.
Use for course specifications, revision notes, essay planning, topic relationships and AI-generated study summaries.
Component 32 — Timelines and sequence visualisations
Build timelines supporting:
* Horizontal and vertical layouts.
* Dates and times.
* Ordered events.
* Historical periods.
* Expandable event descriptions.
* Images where relevant.
* Interactive event selection.
* Optional animated progression.
Use for history, literature, music history, scientific processes, revision plans and exam preparation.
Component 33 — Node editors and network diagrams
Build an interactive graph editor supporting:
* Draggable nodes.
* Connecting nodes.
* Labelled edges.
* Zooming.
* Panning.
* Automatic layout.
* Adding and removing nodes.
* Node selection.
* Connection highlighting.
* Read-only and editable modes.
Use for neural networks, algorithms, concept relationships, database diagrams and educational workflows.
Ensure drag operations work on both mouse and touch devices.
Component 34 — Gantt charts and project roadmaps
Build a scheduling visualisation supporting:
* Tasks.
* Start and end dates.
* Durations.
* Dependencies.
* Milestones.
* Completion percentages.
* Current-date markers.
* Day, week and month views.
* Optional editing.
Use for long-term revision plans, coursework, projects and exam preparation.
Component 35 — Interactive calendars and timetables
Build a reusable calendar system supporting:
* Month views.
* Week views.
* Day views.
* Timetable views.
* Time blocks.
* Events.
* Recurring events.
* Subject colours.
* Dragging and resizing where appropriate.
* Event selection.
* Current-time indicators.
* Overlapping events.
Integrate carefully with the existing StudyLC study planner.
Preserve existing scheduling rules, saved events, supervised study periods and user preferences.
Do not replace the existing planner's business logic merely to introduce a new visual component.
Component 36 — Kanban boards and task organisers
Build a task-board component supporting:
* Configurable columns.
* Task cards.
* Drag-and-drop.
* Keyboard-accessible movement alternatives.
* Priorities.
* Labels.
* Due dates.
* Completion states.
* Sorting.
* Filtering.
Use for revision tasks, coursework, project planning and study organisation.
Component 37 — Decision matrices and comparison tools
Build an interactive comparison component supporting:
* Configurable options.
* Evaluation criteria.
* Weighted importance.
* Scores.
* Automatic ranking.
* Comparison tables.
* Visual score breakdowns.
* Editable assumptions.
* Sensitivity analysis.
Use for subject choices, study methods, educational comparisons, economics and decision-making exercises.
Clearly distinguish illustrative scores from evidence-backed data.

CATEGORY 5 — EDUCATIONAL GRAPHICS AND SIMULATIONS
Component 38 — Interactive mathematical graph plotter
Build a reusable mathematical graphing component supporting:
* Multiple mathematical functions.
* Configurable axes.
* Grid lines.
* Zooming and panning.
* Function labels.
* Adjustable coefficients.
* Movable points.
* Intersections.
* Roots.
* Turning points.
* Tangents.
* Optional derivative visualisation.
* Parametric functions where practical.
* Piecewise functions where practical.
Use a safe mathematical expression parser.
Never evaluate arbitrary user-supplied JavaScript.
Use for Leaving Cert mathematics, applied mathematics, physics, economics and AI-generated explanations.
Component 39 — Interactive geometry and trigonometry
Build a geometry component supporting:
* Points.
* Lines.
* Angles.
* Triangles.
* Circles.
* Polygons.
* Coordinate geometry.
* Adjustable dimensions.
* Draggable vertices.
* Length and angle labels.
* Area and perimeter calculations.
* Transformations.
* Trigonometric relationships.
Allow the visualisation to update immediately when values change.
Use for mathematical proofs, geometry flashcards, trigonometry and interactive lessons.
Component 40 — Physics simulation engine
Build a reusable physics visualisation framework rather than one fixed physics animation.
Support:
* Animated objects.
* Position, velocity and acceleration.
* Forces.
* Vectors.
* Trails.
* Numerical measurements.
* Play and pause.
* Reset.
* Adjustable parameters.
* Time controls.
* Graphs linked to simulation state.
Provide working initial simulation templates for:
* Projectile motion.
* Pendulum motion.
* Simple harmonic motion.
* Uniform acceleration.
* Newton's laws.
* Wave interference.
* Refraction and reflection.
* Gas particle motion.
* Energy transformations.
* Circular motion.
Use appropriate mathematical or numerical models.
Clearly identify simplified assumptions such as neglecting air resistance or using small-angle approximations.
Do not present visually impressive but scientifically incorrect animations.
Component 41 — Electrical circuits and digital logic
Build interactive circuit and logic visualisations supporting:
* Voltage sources.
* Resistors.
* Switches.
* Current indicators.
* Series circuits.
* Parallel circuits.
* Basic circuit measurements.
* Ohm's law calculations.
* Logic gates.
* Binary inputs.
* Truth tables.
* Highlighted active connections.
Provide working examples of:
* Ohm's law.
* Series resistance.
* Parallel resistance.
* Voltage division.
* AND, OR, NOT, XOR, NAND and NOR gates.
Clearly distinguish idealised educational models from professional circuit simulation software.
Component 42 — Interactive economic models
Build a configurable economic graph and simulation system supporting:
* Supply and demand curves.
* Equilibrium.
* Curve shifts.
* Price elasticity.
* Income elasticity.
* Indirect taxes.
* Subsidies.
* Price ceilings.
* Price floors.
* Consumer surplus.
* Producer surplus.
* Deadweight loss.
* Production possibility curves.
* Cost and revenue curves.
* Basic macroeconomic models.
Use mathematically consistent calculations and correctly labelled axes.
Allow sliders and other controls to change parameters in real time.
Use shaded areas to represent meaningful economic quantities.
Use in economics flashcards, interactive lessons, exam preparation and Sparky explanations.
Component 43 — Probability and statistical experiments
Build a simulation component supporting:
* Random sampling.
* Dice.
* Coins.
* Probability distributions.
* Repeated trials.
* Sample sizes.
* Frequency charts.
* Expected versus observed outcomes.
* Configurable random seeds where useful.
* Animated individual trials.
* Large batches of trials.
Provide initial examples for:
* Coin tossing.
* Dice rolling.
* Binomial distributions.
* Sampling distributions.
* The law of large numbers.
* Basic Monte Carlo estimation.
Ensure the simulations use appropriate random sampling and correct calculations.
Component 44 — Interactive 3D models
Build a reusable 3D viewer supporting:
* Rotation.
* Zooming.
* Panning.
* Resetting the view.
* Configurable lighting.
* Labels.
* Object selection.
* Wireframe mode.
* Transparency.
* Optional animation.
* Adjustable dimensions.
* Responsive rendering.
Use Three.js or another appropriate established 3D library.
Provide initial examples for:
* Cubes and geometric solids.
* Three-dimensional coordinate systems.
* Vectors.
* Molecular models.
* Orbital visualisations.
* Mathematical surfaces.
Load the 3D library only when required.
Provide a suitable fallback when WebGL is unavailable.
Component 45 — Whiteboards, drawing and diagram annotation
Build a reusable drawing surface supporting:
* Pen.
* Highlighter.
* Eraser.
* Colour selection.
* Brush sizes.
* Undo and redo.
* Clear.
* Straight lines.
* Basic shapes.
* Text annotations.
* Optional grid backgrounds.
* Image backgrounds.
* Touch and mouse drawing.
* Exporting images.
* Saving and restoring drawing data.
Support educational graph drawing and diagram labelling.
Integrate with existing graph flashcards and Smart Test where appropriate.
Do not destroy existing drawings or change their storage format without a safe compatibility strategy.
Component 46 — Animation and algorithm visualisation engine
Build a reusable step-by-step animation system supporting:
* Play and pause.
* Previous and next steps.
* Restart.
* Adjustable speed.
* Progress tracking.
* Highlighted elements.
* Step explanations.
* Animated transitions.
* Optional automatic playback.
Provide initial examples for:
* Sorting algorithms.
* Pathfinding.
* Binary search.
* Neural network calculations.
* Cellular automata.
* Fractal generation.
* Scientific processes.
* Mathematical transformations.
Use the same animation controls and visual conventions across different experiences.
Allow new visualisations to be added without rebuilding the entire animation infrastructure.

CATEGORY 6 — INTERACTIVE LEARNING
Component 47 — Interactive flashcards
Build a reusable flashcard presentation component supporting:
* Front and back content.
* Flip interactions.
* Previous and next navigation.
* Progress indicators.
* Text.
* Images.
* Mathematical notation.
* Audio.
* Graphs.
* Diagrams.
* Lists.
* Interactive content where appropriate.
* Answer reveal.
* Difficulty feedback.
* Keyboard shortcuts.
Integrate with the existing flashcard and spaced repetition systems.
Preserve existing card types, IDs, decks, sections, review history and scheduling data.
Do not create a competing flashcard storage or spaced repetition system.
The component should improve presentation and interaction while retaining the existing underlying functionality.
Component 48 — Interactive quizzes and answer checking
Build a reusable question component supporting:
* Multiple-choice questions.
* Multiple-select questions.
* True or false.
* Short answers.
* Numerical answers.
* Fill-in-the-blank questions.
* Matching.
* Ordering.
* Diagram labelling.
* Graph drawing.
* Answer explanations.
* Hints.
* Progress tracking.
* Immediate or delayed feedback.
Support deterministic marking for questions with known answers.
Use existing AI marking infrastructure for questions requiring semantic evaluation.
Do not require an AI API request for simple multiple-choice or numerical marking.
Integrate with the existing Smart Test system rather than creating a second competing testing system.
Component 49 — Mathematical notation and rich educational content
Build a rich content renderer supporting:
* Markdown.
* Mathematical notation.
* Inline and display equations.
* Tables.
* Code blocks.
* Headings.
* Lists.
* Definitions.
* Worked examples.
* Expandable explanations.
* Images.
* Audio.
* Embedded approved interactive components.
Use KaTeX or another appropriate mathematical rendering library.
Sanitise all externally supplied and AI-generated content.
Support accessible mathematical output where possible.
Use for Sparky responses, flashcards, notes, course specifications, worked solutions and public educational tools.
Component 50 — Interactive learning experience composer
Build a higher-level component that combines the other 49 component families into complete educational experiences.
Support:
* Multiple content sections.
* Nested components.
* Shared interactive state.
* Linked sliders and graphs.
* Linked simulations and numerical outputs.
* Step-by-step lessons.
* Questions embedded in explanations.
* Configurable layouts.
* Resetting an experience.
* Saving and restoring experience configuration.
* Responsive rendering.
* Optional fullscreen mode.
* Exporting or sharing supported configurations.
For example, an interactive projectile motion lesson might contain:
* A short explanation.
* A projectile animation.
* An initial velocity slider.
* An angle slider.
* A gravity selector.
* Numerical outputs.
* A trajectory graph.
* A mathematical formula.
* A follow-up question.
* An answer explanation.
These must work together as one experience rather than as unrelated individual components.
This component is the foundation of StudyLC Interactive and Sparky's future interactive capabilities.

## UI-C — SPECIALIST LIBRARIES

5. Use established libraries where appropriate
Investigate and select appropriate libraries based on compatibility, performance, licensing and functionality.
Potential libraries include:
* Lucide for icons.
* Apache ECharts for charts and data visualisations.
* Mermaid for flowcharts and diagrams.
* D3.js for specialised data visualisations.
* Three.js for 3D graphics.
* KaTeX for mathematical notation.
* A safe mathematical expression parser for graphing.
* SVG for responsive diagrams.
* Canvas for drawing and animation.
* Native HTML controls and JavaScript for standard interactions.
Use shadcn/ui and Radix UI as visual and interaction design references where useful.
Use the React architecture explicitly required by the master roadmap; do not introduce an additional framework solely to use a specialist library.
Do not install every suggested library unnecessarily.
Choose the smallest appropriate combination that satisfies the requirements.
Prefer established, maintained libraries with compatible licences.
Record dependencies, versions and licensing requirements.
Pin versions rather than loading unpredictable latest versions.
Lazy-load heavy libraries when their corresponding component is first required.
All libraries must be wrapped in the StudyLC design system so that they feel visually consistent.

## UI-D — COMPONENT PLAYGROUND

6. Build a comprehensive developer component catalogue
Create a dedicated developer-facing page at /design-system, or an equivalent route compatible with the existing application.
This page should be called StudyLC UI.
It should be a fully functioning interactive catalogue of all 50 component families.
It must not simply be a list of component names.
Catalogue navigation
Include:
* A searchable component catalogue.
* Category filters.
* Sidebar navigation on desktop.
* Mobile-friendly navigation.
* Component descriptions.
* Component readiness information.
* Light and dark mode controls.
* A responsive preview area.
Organise the components into the six categories defined above.
Individual component demonstrations
Each component page or section should contain:
1. Component name.
2. Description.
3. A working default demonstration.
4. Multiple realistic variations.
5. Interactive configuration controls.
6. Relevant component properties.
7. Example data.
8. Example usage code.
9. Copyable configuration.
10. Accessibility considerations.
11. Relevant mobile behaviour.
12. Recommended use cases within StudyLC.
13. Known limitations.
All demonstrations must actually function.
Do not use screenshots or static placeholders instead of working components.
Global design editor
Add a design-token playground that allows me to experiment with:
* Accent colour.
* Background colours.
* Border colours.
* Typography.
* Font sizes.
* Spacing.
* Border radius.
* Shadows.
* Animation speed.
* Light and dark mode.
Changes should immediately update the component demonstrations.
Provide:
* Reset to defaults.
* Export design tokens.
* Import design tokens.
* Copy CSS variables.
* Desktop, tablet and mobile preview widths.
Experimental changes must remain isolated to the playground unless explicitly applied.
Do not automatically modify production styling or other users' settings.
Combined experience demonstrations
Include several complete examples that combine multiple components:
* Study performance dashboard.
* Interactive physics lesson.
* Interactive economics lesson.
* Mathematics graph explorer.
* Flashcard testing experience.
* Revision planner.
* Course specification coverage dashboard.
* Interactive AI response.
* Mobile study interface.
* Data table with linked charts.
The purpose of this page is to allow me to see, test and approve the design system before it is applied across the existing website.
Do not expose sensitive developer information or privileged controls publicly.

## EDU-D — DESIGN AND USER EXPERIENCE

11. Overall design requirements
Use the existing StudyLC and StudyJC visual identity as the foundation.
If a reusable interactive component library has already been implemented or is being developed, use it.
New features should feel native to the existing platform.
The interface should be:
* Modern.
* Clean.
* Professional.
* Visually engaging.
* Easy to understand.
* Responsive.
* Accessible.
* Consistent.
* Fast.
* Appropriate for secondary-school students.
Avoid excessive gradients, unnecessarily large cards, excessive animations and generic AI-generated dashboard styling.
Use space efficiently.
Do not make the entire website feel like one enormous dashboard containing hundreds of competing statistics.
Use progressive disclosure so beginners can use simple functionality while advanced students can access more detailed controls.
12. Reusable interactive elements
Where appropriate, implement features using shared components such as:
* Interactive charts.
* Bar charts.
* Line charts.
* Scatter plots.
* Histograms.
* Progress indicators.
* Heatmaps.
* Calendars.
* Timelines.
* Sliders.
* Segmented controls.
* Searchable select menus.
* Multi-select controls.
* Collapsible panels.
* Expandable explanations.
* Comparison tables.
* Formula renderers.
* Mathematical input fields.
* Interactive diagrams.
* Graph plotting surfaces.
* Drag-and-drop interfaces.
* Audio players.
* Waveform displays.
* Recording interfaces.
* Question cards.
* Answer feedback cards.
* Study session summaries.
* Checklist components.
* Data-entry forms.
* Empty states.
* Loading states.
* Error states.
* Confirmation dialogs.
Do not recreate the same component independently in each feature.
Support keyboard navigation, screen readers, appropriate contrast, touch interaction and reduced motion.
Do not communicate critical information through colour alone.
13. Navigation and feature organisation
Avoid adding a new top-level sidebar button for every feature.
Most new capabilities should be organised within existing sections.
Use an organisation broadly similar to:
Study
* Today's recommended study.
* Guided study sessions.
* Topic revision.
* Focus sessions.
* Study catch-up.
* Study schedule.
Flashcards
* Existing flashcard systems.
* Mistake-based flashcards.
* Vocabulary.
* Diagram revision.
* Music revision.
* Spaced repetition.
Exam Papers
* Full examination papers.
* Questions by topic.
* Custom examination papers.
* Marking schemes.
* Worked explanations.
* Listening examinations.
* Examination simulations.
Tests and Exams
* Diagnostic tests.
* Recorded results.
* Predicted grades.
* Examination readiness.
* AI marking.
* Exam timetable.
* Timed practice.
Subjects and Coursework
* Curriculum overview.
* Topic mastery.
* Subject resources.
* Coursework projects.
* Subject-specific interactive activities.
CAO and Future Planning
* Points calculator.
* Predicted points.
* Course eligibility.
* Course exploration.
* Subject choice.
* College entry requirements.
Insights
* Academic progress.
* Knowledge gaps.
* Study effectiveness.
* Mistake patterns.
* Examination readiness.
* Curriculum coverage.
* Prediction uncertainty.
Tools
* Publicly accessible educational utilities.
* Calculators.
* Language tools.
* Simulations.
* Planning utilities.
* Referencing tools.
Treat this as a proposed information architecture.
Inspect the existing navigation and adapt it rather than unnecessarily rebuilding it.



# IV — STUDYLC INTERACTIVE, SPARKY AND SHARED UI ADOPTION

## UI-E — STUDYLC INTERACTIVE AND SPARKY

7. Build a secure structured interactive rendering system
Create a permanent infrastructure that allows Sparky and other parts of StudyLC to generate interactive experiences.
The AI should not need to generate the HTML, CSS and JavaScript for ordinary interactive responses.
Instead, it should return structured configurations describing:
* Which approved components to display.
* Their content.
* Their data.
* Their parameters.
* Their controls.
* Their layout.
* Their mathematical model.
* Their shared state.
* Their allowed interactions.
The frontend should validate these configurations and render the corresponding components.
Create a versioned, documented component schema.
An illustrative configuration might look like:
{
  "schemaVersion": 1,
  "type": "experience",
  "title": "Projectile motion",
  "state": {
    "velocity": 20,
    "angle": 45,
    "gravity": 9.81
  },
  "children": [
    {
      "type": "richText",
      "content": "Explore how launch angle affects projectile motion."
    },
    {
      "type": "physicsSimulation",
      "model": "projectileMotion",
      "bindings": {
        "velocity": "velocity",
        "angle": "angle",
        "gravity": "gravity"
      }
    },
    {
      "type": "slider",
      "label": "Initial velocity",
      "binding": "velocity",
      "min": 5,
      "max": 50,
      "step": 1,
      "unit": "m/s"
    },
    {
      "type": "slider",
      "label": "Launch angle",
      "binding": "angle",
      "min": 0,
      "max": 90,
      "step": 1,
      "unit": "degrees"
    },
    {
      "type": "metric",
      "label": "Horizontal range",
      "calculation": "projectileRange",
      "inputs": ["velocity", "angle", "gravity"],
      "unit": "m"
    }
  ]
}
This example is illustrative. Design a robust final schema based on the actual component architecture.
Component registry
Create a central registry that defines:
* Component identifiers.
* Supported properties.
* Required properties.
* Default values.
* Property validation.
* Allowed child components.
* Allowed events.
* State-binding support.
* Supported mathematical models.
* Whether the component can be generated by AI.
* Component schema versions.
Do not allow the AI to instantiate arbitrary privileged website components.
Only explicitly approved components should be available to the AI renderer.
For example, a chart or quiz can be generated by Sparky, but a privileged account-management dialog must not be available through AI-generated configurations.
Shared state
Components inside an interactive experience must be able to share state.
For example:
* Moving a slider updates a graph.
* Changing a graph parameter updates a numerical metric.
* Selecting a data point reveals an explanation.
* Answering a question updates a progress indicator.
* Changing a simulation parameter updates its mathematical formula.
* Selecting a subject updates multiple charts.
State updates should happen locally and immediately.
Do not send AI API requests every time a student interacts with a control.
Use isolated state for each experience so that two experiences in the same conversation cannot interfere with one another.
Mathematical models
Create a registry of approved mathematical functions and simulation models.
Support safe configurable expressions where necessary.
Use a restricted mathematical expression parser or equivalent safe evaluation mechanism.
Do not use JavaScript eval, new Function or arbitrary executable strings.
Allow future models to be added through a documented registration process.
AI integration
Inspect the existing Sparky AI implementation and integrate the interactive rendering system into its response pipeline.
Sparky should be able to produce:
* Ordinary text responses.
* Responses containing charts.
* Responses containing diagrams.
* Responses containing quizzes.
* Responses containing interactive simulations.
* Responses containing combinations of multiple components.
Preserve existing text streaming behaviour where practical.
Structured interactive content should render once sufficiently complete and validated.
Do not display raw JSON to the student during normal operation.
If an interactive configuration is invalid, provide a graceful text fallback rather than breaking the conversation.
AI instructions
Update Sparky's relevant system instructions so that it understands:
* The available approved components.
* Their schemas.
* When interactive content is educationally useful.
* How to combine components.
* How to create valid configurations.
* How to use appropriate mathematical models.
* How to avoid unnecessary visualisations.
* How to keep explanations appropriate to the Irish Leaving Certificate.
* How to distinguish illustrative data from factual data.
Sparky should not generate an interactive component for every response.
Use interactive content when it genuinely improves understanding, exploration, comparison or practice.
For simple questions, ordinary text is often preferable.
Example supported requests
The system should be capable of responding interactively to requests such as:
* Explain price elasticity of demand.
* Show me how changing the angle affects projectile motion.
* Explain the forgetting curve.
* Make me a quiz on Newton's laws.
* Show me how a quadratic changes when I change its coefficients.
* Explain the effect of an indirect tax.
* Create a mind map of this chapter.
* Show me my weakest topics.
* Compare my study performance across subjects.
* Explain wave interference.
* Show me how a logic gate works.
* Create an interactive probability experiment.
* Help me understand standard deviation.
* Show me a 3D representation of vectors.
* Create a timeline of these historical events.
* Explain this course specification learning outcome interactively.
The goal is not to create a fixed set of lessons. The goal is to create infrastructure that allows new lessons to be assembled from reusable components.

8. Advanced custom simulations
The 50 component families should not represent a permanent upper limit on what Sparky can create.
Design the infrastructure so that new models, components and educational experiences can be registered in the future.
Where practical, support a declarative graphics system with approved graphical primitives such as:
* Points.
* Lines.
* Paths.
* Circles.
* Rectangles.
* Polygons.
* Text labels.
* Arrows.
* Coordinate axes.
* Images.
* Groups.
* Transformations.
* Configurable animations.
Allow graphical properties to reference approved state variables and mathematical expressions.
This should enable novel interactive diagrams without requiring a separately hardcoded simulation for every educational topic.
If arbitrary AI-generated HTML, CSS or JavaScript is considered in the future, treat it as a separate, optional and significantly more restricted system.
Do not execute arbitrary AI-generated code in the main StudyLC application.
Any future custom-code execution must be isolated from:
* Authentication tokens.
* Supabase credentials.
* User data.
* Local storage.
* The parent application DOM.
* Privileged application functions.
* Unrestricted network access.
Do not introduce an unsafe custom-code execution feature merely to increase the apparent flexibility of the system.

## EDU-S — AI ASSISTANT INTEGRATION

76. Shared AI capability access
Extend the existing AI assistant so it can access the new educational services through well-defined, permission-controlled interfaces.
The AI should not independently recreate calculations that already exist in deterministic services.
For example, if asked:
"What points am I likely to get?"
The AI should retrieve the student's result prediction and explain it.
If asked:
"What should I study tonight?"
The AI should use the revision recommendation service.
If asked:
"What topics am I worst at in Physics?"
The AI should retrieve relevant mastery evidence.
If asked:
"Make me a test on my mistakes."
The AI should use the mistake tracker and question selection service.
If asked:
"What do I need in my written examination to get a H1?"
The AI should use the marks-needed calculator.
If asked:
"Can I get into this college course?"
The AI should use verified course eligibility data and explain uncertainty.
Do not make the AI invent results from unavailable user data.
77. AI-generated interactive responses
Where the existing AI interface supports structured responses, allow it to display useful reusable components.
Examples:
* Grade prediction summaries.
* Topic mastery charts.
* Personalised study plans.
* Examination question cards.
* Interactive graphs.
* Marks-needed calculators.
* Formula explanations.
* Comparison tables.
* Coursework checklists.
* Relevant simulation components.
Use a validated component registry.
The AI should return structured information that approved components render.
Do not execute arbitrary AI-generated JavaScript or HTML.
Do not expose database access directly to generated code.
Validate component types, properties and action parameters.
78. AI action permissions
The AI may help create or suggest:
* Flashcards.
* Revision sessions.
* Tasks.
* Practice tests.
* Mistake entries.
* Coursework milestones.
However, sensitive or destructive operations require appropriate safeguards.
In particular:
* Do not let the AI silently delete decks.
* Do not let the AI overwrite complete user state.
* Do not let the AI remove coursework.
* Do not let the AI delete assessment history.
* Do not let the AI alter official curriculum data.
* Do not let the AI modify another user's information.
Require meaningful confirmation for destructive or extensive changes.
Use validated server-side operations with appropriate user permissions.
Preserve recoverability.
79. AI performance and cost controls
Use the existing website AI infrastructure where appropriate.
Do not assume unlimited free AI usage.
Prefer:
* Deterministic calculations.
* Cached curriculum information.
* Reusable generated content.
* Small relevant context retrieval.
* Structured responses.
* Request deduplication.
* Appropriate rate limiting.
* Validation.
* Graceful failure handling.
Do not send complete curriculum specifications, complete flashcard libraries or entire user histories with every AI request.
Retrieve only relevant context.
Do not expose private API keys to browsers.
Support useful non-AI alternatives for core functionality.

## UI-F — WEBSITE-WIDE INTEGRATION

9. Existing application integration plan
After building and testing the component library, prepare a staged integration plan for the existing website.
Flashcards
Use the new system for:
* Deck cards.
* Selection menus.
* Editing controls.
* Mathematical notation.
* Graph cards.
* Interactive diagrams.
* Audio presentation.
* Test questions.
* Progress indicators.
* Answer feedback.
* Spaced repetition insights.
Preserve all existing flashcard data, card types, IDs, decks, sections, community functionality and review history.
Smart Test
Use the new quiz, graph, whiteboard and rich content components.
Preserve the existing intelligent question generation, marking, spaced repetition, subject filtering, continuous question feed and save/resume behaviour.
Do not introduce a competing testing system.
Study planner
Use the calendar, timetable, task organiser, date picker, time picker, progress and selection components.
Preserve all existing scheduling logic, classes, study periods, time blocks, task data and user preferences.
Insights
Use the data visualisation library for:
* Study time.
* Review activity.
* Mastery.
* Topic weaknesses.
* Exam performance.
* Subject comparisons.
* Revision consistency.
* Spaced repetition.
* Course specification coverage.
Use real available user data.
Do not fabricate metrics when the required underlying data does not exist.
Display appropriate empty states or explain when more data is required.
Course specifications
Use:
* Accordions.
* Mind maps.
* Hierarchical visualisations.
* Learning outcome cards.
* Coverage heatmaps.
* Progress indicators.
* Topic filters.
* Interactive educational explanations.
Preserve the existing course specification data and caching infrastructure.
Exam papers
Use:
* Improved filters.
* Search fields.
* Year selectors.
* Contextual menus.
* Loading states.
* Split-view controls.
* Marking scheme presentation.
* Mathematical notation.
* Annotation tools where appropriate.
Preserve exam paper scroll positions and existing navigation behaviour.
Do not introduce unnecessary PDF reloads.
Public study tools
Use the component library for public calculators, graphing tools, simulations and other educational resources.
Where appropriate, give complete tools dedicated public URLs.
Ensure public tools:
* Work without requiring authentication.
* Have appropriate page titles and metadata.
* Have canonical URLs.
* Include useful explanatory text.
* Are accessible on mobile.
* Can be discovered by search engines.
* Offer an unobtrusive invitation to sign up for StudyLC.
Do not accidentally expose private study data through public routes.
Sparky
Integrate the structured interactive renderer into conversations.
Ensure that interactive content feels like a natural part of the AI response rather than an unrelated embedded application.
Settings and onboarding
Use consistent inputs, toggles, selection controls, dialogs and progress indicators.
Preserve existing account settings and preferences.
Mobile PWA
Ensure shared components work within the existing mobile flashcard experience.
Do not reintroduce desktop-only editing controls, navigation or unrelated features into the mobile flashcard interface unless specifically requested.



# V — SHARED ASSESSMENT, PLANNING AND EXAMINATION PRACTICE

## EDU-J — ASSESSMENT, GRADES AND PREDICTIONS

32. Shared assessment results system
Extend the existing tests and examinations functionality.
Support recording results from:
* Class tests.
* Christmas examinations.
* Summer examinations.
* Mock examinations.
* Coursework.
* Oral assessments.
* Practical assessments.
* Written examinations.
* Diagnostic tests.
* Examination practice.
Each record should support:
* Subject.
* Level.
* Date.
* Assessment type.
* Marks achieved.
* Maximum marks.
* Percentage.
* Assessment components.
* Relevant topics.
* Source of result.
* Reliability or assessment category.
* Optional feedback.
Distinguish manually recorded school results from AI-estimated practice results.
Do not silently mix them together as equivalent evidence.
33. Leaving Certificate grade boundaries calculator
Create or extend a shared grade conversion engine.
Support appropriate Irish examination grading systems.
Use current and cohort-appropriate official grading rules.
Support:
* Marks to percentage.
* Percentage to grade.
* Grade to points.
* Higher Level.
* Ordinary Level.
* Other applicable levels where supported.
* Junior Cycle descriptors.
Account for any relevant official rules rather than assuming every assessment uses the same grading system.
Provide a public grade calculator page.
Integrate grade conversion throughout examination records, CAO planning, predicted results and coursework calculations.
Do not maintain separate hard-coded grade tables across multiple tools.
34. Marks-needed calculator
Create a shared assessment outcome calculation engine.
Given completed assessment components, component weightings and a target overall grade, calculate what performance is required in remaining components.
Support combinations of:
* Written examinations.
* Orals.
* Listening components where independently weighted.
* Coursework.
* Projects.
* Practical examinations.
* Other applicable components.
Use subject- and cohort-specific official weightings where available.
Allow manual overrides for hypothetical scenarios.
For example, a student could enter an estimated coursework mark and determine what written examination result would be needed for a H2.
Handle:
* Targets already achieved mathematically.
* Targets that are mathematically impossible under the assumptions.
* Missing component marks.
* Estimated marks.
* Multiple remaining components.
* Rounding rules.
* Uncertain component results.
Provide a public marks-needed calculator.
Inside the registered website, automatically populate known component information and target grades.
Show useful scenario ranges when component marks are unknown.
35. Intelligent result predictor
Develop a result prediction service shared across the platform.
This is a major feature.
The purpose is to help students understand their likely academic position and plan accordingly, not to promise exact examination results.
Public version
Create a publicly accessible Leaving Certificate result predictor.
Allow students to manually enter:
* Subjects.
* Levels.
* Recent assessment results.
* Mock examination results where available.
* Coursework estimates.
* Target grades.
* Relevant examination year.
Provide:
* Estimated subject grade ranges.
* Central estimates where sufficiently supported.
* Estimated CAO points ranges.
* Scenarios.
* Evidence strength.
* Explanations.
* Areas where more information would improve the estimate.
Integrated version
Automatically use relevant available information from:
* Recorded school results.
* Mock examinations.
* Timed practice papers.
* Verified practice results.
* Topic mastery.
* Coursework estimates.
* Assessment weightings.
* Recent performance.
* Examination cohort.
Do not ask students to re-enter information already available.
Automatically update estimates when relevant data changes.
Prediction methodology
Start with a transparent, deterministic and documented estimation approach.
Give appropriate consideration to:
* Recency.
* Assessment comparability.
* Reliability.
* Sample size.
* Formal versus informal assessment.
* Timed versus untimed practice.
* Relevant curriculum coverage.
* Missing evidence.
Avoid unjustified assumptions about how much a student will improve.
Do not claim statistical confidence intervals unless they are derived from a genuinely calibrated statistical model.
Where there is insufficient evidence, display insufficient evidence rather than generating a misleading prediction.
Clearly distinguish:
* Current demonstrated performance.
* Estimated examination outcome.
* Student target.
* Hypothetical improvement scenario.
Prediction scenarios
Allow students to explore scenarios such as:
* Improving a subject by one grade.
* Achieving a particular coursework mark.
* Improving the sixth-best subject.
* Changing an assumed assessment result.
* Comparing several hypothetical outcomes.
Use the shared CAO points calculation engine.
Integration
Make predictions available to:
* Student dashboard.
* Insights.
* Subject pages.
* CAO planner.
* Study planner.
* AI assistant.
* Examination readiness assessment.
Use prediction gaps as one planning input, not the sole basis for deciding what students should study.
36. CAO points calculation improvements
Extend the existing CAO points calculator rather than replacing it unnecessarily.
Ensure it supports applicable official rules, including relevant subject-counting and bonus-point rules.
Automatically select the appropriate eligible subjects for points calculations.
Provide:
* Current recorded points.
* Predicted points range.
* Target points.
* Hypothetical scenarios.
* Subject contributions.
* Potential improvements.
Integrate with the result predictor and subject planning.
Allow public visitors to use the calculator manually.
Registered users should be able to use existing results and predictions automatically.

## EDU-L — OFFICIAL EXAMINATION DATES

40. Personalised official examination timetable
Create a public and integrated examination timetable capability.
Use official examination timetables for the relevant year.
Support Leaving Certificate and Junior Cycle as appropriate.
Store:
* Examination year.
* Subject.
* Paper.
* Level where relevant.
* Date.
* Start time.
* Duration or end time.
* Applicable notes.
* Official source.
* Verification date.
* Revision status.
Do not invent future examination dates.
If an official timetable has not been published, display that clearly.
Public interface
Allow students to select subjects and generate a personalised timetable.
Provide:
* Calendar view.
* List view.
* Individual examination countdowns.
* Print-friendly layout.
* Calendar export.
* Optional local saving.
Registered interface
Automatically use selected subjects and levels.
Integrate examination dates with:
* Study planner.
* Revision recommendations.
* Upcoming examinations.
* Insights.
* Assessment readiness.
* Calendar.
* AI assistant.
When official information changes, update the shared timetable data rather than updating each interface independently.
41. Examination countdown
Create a public examination countdown page.
Support:
* General examination commencement.
* Individual subject examinations.
* Personalised examination dates.
* Days remaining.
* Weeks remaining.
* Optional revision milestones.
Use the shared examination timetable service.
Inside StudyLC, incorporate countdowns into the dashboard and relevant subject pages.
Avoid excessive anxiety-inducing countdown messages.
Provide useful planning information alongside the countdown.

## EDU-E — EXAMINATION PRACTICE SYSTEM

14. Examination questions by topic
Create or substantially improve a comprehensive examination question database and question finder.
This is a major priority.
Use the existing examination paper archive as the starting point.
Investigate the current manifest, PDF sources, examination metadata and marking scheme associations.
Develop a method for identifying individual questions and question parts within examination papers.
Each question should support relevant metadata including:
* Stable question identifier.
* Examination type.
* Subject.
* Level.
* Year.
* Paper.
* Examination session.
* Question number.
* Subpart.
* Maximum marks.
* Main topic.
* Secondary topics.
* Curriculum outcomes.
* Question type.
* Relevant specification.
* Question source.
* Original PDF page.
* Marking scheme source.
* Marking scheme page.
* Estimated difficulty, where supported.
* Metadata confidence.
* Review status.
Preserve the original question's diagrams, formatting, tables, equations and references.
Do not assume that extracting plain text from a PDF is sufficient.
Support questions with multiple subparts and questions whose information spans multiple pages.
Where individual question extraction is unreliable, provide a link or anchored view of the original examination paper rather than inventing or damaging question content.
Use deterministic extraction where possible.
AI may assist with classification and metadata generation, but generated classifications must be validated and uncertainty retained.
Do not mark AI-inferred topic classifications as officially verified.
Check the rights and permitted uses of examination materials.
Do not reproduce proprietary commercial mock papers, textbook content or competitor resources without appropriate permission.
Question finder interface
Students should be able to filter questions by:
* Subject.
* Level.
* Examination year.
* Topic.
* Subtopic.
* Curriculum outcome.
* Paper.
* Question type.
* Marks.
* Estimated difficulty.
* Questions attempted.
* Questions not attempted.
* Incorrectly answered questions.
* Previously saved questions.
Allow students to create a practice session from matching questions.
Allow question sets to be customised by:
* Number of questions.
* Available time.
* Total marks.
* Selected topics.
* Difficulty preference.
* Inclusion of weak topics.
* Inclusion of previous mistakes.
Question viewer
The question viewer should support:
* Clear original question presentation.
* Associated diagrams and source material.
* Mathematical notation.
* Answer entry.
* Photograph upload where appropriate.
* Whiteboard and graph drawing.
* Timer.
* Marking scheme toggle.
* Hint system.
* Step-by-step explanation.
* Similar-question suggestions.
* Save question.
* Report incorrect classification or display.
Integrate with the existing examination paper interface rather than building an entirely unrelated viewer.
Public version
Create a public examination question finder.
Also create useful subject and topic landing pages where sufficient verified content exists.
Examples:
* /exam-questions
* /leaving-cert/maths/differentiation
* /leaving-cert/physics/mechanics
* /leaving-cert/economics/elasticity
Use existing routing conventions and avoid conflicting with existing URLs.
Do not mass-produce hundreds of empty or low-quality SEO pages.
15. Custom examination paper builder
Allow students to generate custom examination papers from the question database.
Support:
* Subject and level.
* Topic selection.
* Total duration.
* Total available marks.
* Number of questions.
* Difficulty preference.
* Weak-topic inclusion.
* Previous-mistake inclusion.
* Specific examination years.
* Paper structure where appropriate.
Allow the resulting paper to be:
* Completed interactively.
* Printed.
* Exported where supported.
* Saved.
* Resumed.
* Shared through an appropriate privacy-preserving mechanism.
Provide a corresponding marking scheme view.
Clearly distinguish:
* Original SEC questions.
* AI-generated practice questions.
* Teacher or administrator-authored questions.
* Official examination papers.
* StudyLC-generated practice papers.
Do not label generated papers as official mock examinations.
16. Timed examination simulations
Create an examination practice mode.
Support:
* Full papers.
* Custom papers.
* Individual sections.
* Individual timed questions.
* Configurable time allowances.
* Optional breaks.
* Automatic saving.
* Pause behaviour appropriate to the selected mode.
* Time remaining.
* Time spent by question.
* Unanswered question indicators.
* Flagged questions.
* Completion review.
Provide an examination technique summary afterwards.
Where supported by evidence, identify whether the student:
* Spent disproportionate time on particular questions.
* Left questions unanswered.
* Lost marks through recurring mistakes.
* Struggled with particular topics.
* Improved relative to previous comparable attempts.
Do not prevent students from accessing their work because a timer expired.
Integrate the results into examination records, topic mastery, mistake tracking and future revision.
17. Examination time allocation calculator
Build a shared examination time planning engine.
Calculate suggested time allocations based on:
* Examination duration.
* Marks per question.
* Required and optional questions.
* Reading time.
* Review time.
* Student preferences.
Account for examinations where candidates choose between questions.
Where official paper structure is known, use it automatically.
Provide both:
* A public time allocation calculator.
* Integrated time guidance within examination practice.
For example, if a student spends excessive time on a low-mark question, provide an optional useful indication based on their chosen timing strategy.
Do not present a time allocation suggestion as an official examination rule.

## EDU-F — INTELLIGENT MARKING AND FEEDBACK

18. AI examination answer correction
Create or extend an intelligent examination answer evaluation system.
Students should be able to submit answers using:
* Typed text.
* Mathematical notation.
* Photographs of handwritten work.
* Graphs.
* Diagrams.
* Whiteboard drawings.
* Supported document uploads.
Use the corresponding official marking scheme when available.
The marking pipeline should consider:
1. The original question.
2. The relevant marking scheme.
3. The submitted answer.
4. Maximum available marks.
5. Marking instructions.
6. Valid alternative approaches.
7. Mathematical or factual accuracy.
8. Answer completeness.
9. Uncertainty in recognising handwriting.
10. Uncertainty in interpreting the marking scheme.
Use deterministic checking where appropriate, particularly for numerical answers, mathematical equivalence and structured questions.
AI should assist with interpretation and explanation rather than replace reliable mathematical verification.
Return structured feedback including:
* Estimated mark.
* Maximum mark.
* Awarded marks.
* Missing marks.
* Correct elements.
* Incorrect elements.
* Missing information.
* Suggested improvements.
* Relevant marking scheme references.
* Misconceptions.
* Appropriate alternative methods.
* Confidence and limitations.
Allow students to inspect the official marking scheme themselves.
Students should be able to correct a wrongly transcribed answer, adjust an estimated mark or report unreliable feedback.
Do not silently treat uncertain AI marking as ground truth.
Different marking approaches
Support subject-appropriate evaluation.
Mathematics:
* Mathematical equivalence.
* Correct method.
* Intermediate steps.
* Arithmetic mistakes.
* Units.
* Appropriate partial credit.
Science:
* Definitions.
* Calculations.
* Scientific reasoning.
* Experimental procedures.
* Diagrams.
* Units and significant figures.
Economics and humanities:
* Relevant knowledge.
* Explanation.
* Application.
* Evaluation.
* Examples.
* Question-specific marking requirements.
Languages:
* Communication.
* Comprehension.
* Grammar.
* Vocabulary.
* Accuracy.
* Appropriate register.
English:
* Understanding of the task.
* Relevant evidence.
* Coherence.
* Development of ideas.
* Analysis.
* Language quality.
Use actual marking criteria for the relevant assessment.
Do not invent a universal marking rubric and apply it to every subject.
Integration
After evaluating an answer:
* Record the attempt.
* Update relevant topic evidence.
* Offer appropriate mistake records.
* Recommend follow-up practice.
* Update relevant Insights.
* Make the result available to revision planning.
* Recalculate grade estimates where the evidence is sufficiently reliable.
19. Essay planning and feedback
Create an essay planning and development capability.
Integrate it into subject resources, examination practice and the AI assistant.
Support subjects where extended written answers are appropriate.
Provide tools for:
* Understanding the question.
* Identifying command words.
* Brainstorming relevant ideas.
* Organising arguments.
* Planning paragraphs.
* Recording quotations or evidence.
* Developing introductions.
* Connecting arguments.
* Analysing examples.
* Reviewing coherence.
* Checking whether the question has been answered.
Provide a structured essay workspace with editable sections and autosave.
Allow students to receive feedback on their own work.
Include a public essay planning interface, particularly for Leaving Certificate English.
Do not turn this into a tool whose primary purpose is generating submission-ready coursework or assessed assignments.
For formal coursework, respect the relevant assessment rules.
20. Command-word trainer
Create a small but useful integrated educational capability explaining examination command words.
Examples include:
* Define.
* Describe.
* Explain.
* Compare.
* Contrast.
* Discuss.
* Evaluate.
* Analyse.
* Calculate.
* Derive.
* Outline.
* Justify.
Explain differences using subject-appropriate examples.
Integrate explanations into examination questions.
If a student repeatedly loses marks because they misunderstand a command word, recommend appropriate practice.
This should be a reusable educational resource rather than a large independent section.

## EDU-G — CURRICULUM MASTERY AND DIAGNOSTICS

21. Personalised syllabus tracker
Build on the existing course specification functionality.
The system should map a student's subjects to the correct official curriculum specification.
Display:
* Subject.
* Main topics.
* Subtopics.
* Learning outcomes.
* Coverage.
* Demonstrated knowledge.
* Recent practice.
* Evidence strength.
* Areas requiring revision.
* Unassessed topics.
Allow students to record whether a topic has been taught, introduced or independently studied.
Distinguish between:
* Not yet taught.
* Not yet studied.
* Studied but untested.
* Some evidence of understanding.
* Demonstrated understanding.
* Revision recommended.
* Insufficient evidence.
Do not present a student with a misleadingly precise mastery percentage when there is very little evidence.
If numeric indicators are used, accompany them with evidence strength and clear explanations.
Evidence sources
Use appropriate evidence from:
* Flashcard tests.
* Spaced repetition results.
* Examination questions.
* Diagnostic tests.
* Recorded school examinations.
* AI-marked answers.
* Diagram activities.
* Listening practice.
* Oral practice.
* Simulations with assessed questions.
* Student self-assessments.
Self-assessment should not carry the same evidential weight as verified examination performance.
Repeated attempts at identical questions should not artificially inflate mastery.
Topic mastery engine
Develop a transparent evidence aggregation model.
Consider:
* Correctness.
* Marks achieved.
* Question difficulty where supported.
* Recency.
* Breadth of evidence.
* Independence of attempts.
* Type of learning activity.
* Reliability of assessment.
* Evidence quantity.
* Retention over time.
The first version may use a straightforward deterministic weighted model.
Do not introduce complicated machine learning without sufficient data and validation.
Document the scoring assumptions.
Allow future calibration and improvement.
Public syllabus checklist
Provide publicly accessible subject syllabus checklists.
Visitors should be able to manually track their progress locally.
Registered students should benefit from automatically collected evidence.
Do not create a separate checklist data model that conflicts with the integrated curriculum tracker.
22. Diagnostic knowledge tests
Create diagnostic tests that help identify what a student should study.
Allow diagnostics at:
* Whole-subject level.
* Topic level.
* Subtopic level.
* Curriculum outcome level.
Support several question formats:
* Multiple choice.
* Short answer.
* Numerical answer.
* Mathematical working.
* Definitions.
* Matching.
* Ordering.
* Diagram labelling.
* Graph interpretation.
* Listening questions.
* Examination-style questions.
Where appropriate, select questions adaptively.
A diagnostic should not waste a student's time asking dozens of questions about an area where strong evidence already exists.
It should also not conclude that an entire topic is understood based on one easy question.
Provide results identifying:
* Strong topics.
* Weak topics.
* Untested areas.
* Possible misconceptions.
* Recommended next activities.
* Evidence limitations.
Integrate with the study planner and mastery engine.
23. Examination readiness assessment
Create an examination readiness view.
Combine relevant information such as:
* Curriculum coverage.
* Demonstrated mastery.
* Recent examination performance.
* Performance under timed conditions.
* Upcoming examination date.
* Outstanding coursework.
* Unassessed topics.
* Consistency of available evidence.
Present readiness as a structured assessment rather than an arbitrary single number.
Show why particular areas require attention.
For example:
* Strong understanding but limited timed practice.
* Good flashcard recall but weak extended answers.
* Sufficient coverage but poor recent retention.
* Insufficient evidence to assess a topic.
* Important topics not yet taught.
Use this information to recommend appropriate study activities.

## EDU-H — PERSONALISED STUDY INTELLIGENCE

24. Today’s recommended study
Create a central feature answering the question:
"What should I study today?"
This should become one of the most useful parts of the platform.
The system should automatically recommend a realistic study session based on information the website already knows.
Consider:
* Available time.
* Existing timetable.
* Supervised study.
* Subject priorities.
* Upcoming examinations.
* Coursework deadlines.
* Topic mastery.
* Previous mistakes.
* Spaced repetition requirements.
* Student targets.
* Recent study activity.
* Teacher-assigned tasks.
* Topics not yet assessed.
* Student preferences.
Provide an explanation of why each activity has been selected.
For example:
* Physics electricity practice because recent examination performance was weak.
* Spanish vocabulary because several cards are due for revision.
* Mathematics integration because a test is approaching.
* English essay planning because the student has practised recall but not written responses.
Allow students to:
* Start the recommended session.
* Change available time.
* Swap an activity.
* Skip an optional activity.
* Prioritise a subject.
* Reschedule work.
* Adjust session intensity.
Respect existing fixed timetable commitments and supervised study rules.
25. Guided study sessions
The website should not merely say:
"Study Physics for 30 minutes."
It should provide a meaningful activity sequence.
Example:
1. Recall key formulas for three minutes.
2. Complete two relevant flashcards.
3. Attempt a selected examination question.
4. Review the marking scheme.
5. Correct a mistake.
6. Complete a short follow-up question.
7. Record the session outcome.
Build activity sequences from existing educational capabilities.
Do not create separate duplicate flashcard or question interfaces specifically for guided sessions.
The session should transition between existing components while retaining context.
Automatically record completed activities.
Allow students to resume interrupted sessions.
26. Intelligent study planner improvements
Extend the current study planner and timetable.
Support:
* Short-term and long-term planning.
* Weekly subject targets.
* Examination countdowns.
* Topic-level planning.
* Coursework deadlines.
* Fixed commitments.
* Flexible study activities.
* Breaks.
* School holidays.
* Missed sessions.
* Workload balancing.
When a student misses a flexible session, redistribute unfinished work sensibly.
Do not repeatedly push unfinished work forward until an unrealistic backlog accumulates.
Distinguish essential deadlines from optional revision.
Avoid recommending unsustainable study schedules.
Provide explanations when targets cannot realistically fit within available time.
27. Study catch-up planner
Create a shared catch-up planning capability.
This is particularly useful for students who feel behind or have only a limited period before examinations.
The public interface should ask for:
* Examination date.
* Subjects.
* Current estimated progress.
* Available study time.
* Target grades.
* Main areas of concern.
Generate a realistic revision strategy.
The registered version should use the student's existing curriculum coverage, knowledge evidence, timetable and goals.
Provide:
* Weekly priorities.
* Topic recommendations.
* Suggested activity types.
* Revision intervals.
* Realistic milestones.
* Opportunities to adjust the plan.
Do not promise that following a plan guarantees a particular grade.
Avoid shame-based messages or suggestions that students sacrifice sleep or necessary rest.
28. Printable study timetable generator
Create a public study timetable generator using the existing scheduling engine.
Support:
* Subject selection.
* Available days.
* Available time.
* Breaks.
* Fixed activities.
* Subject priorities.
* Target study hours.
* Colour coding.
* Weekly timetable preview.
* Print-friendly output.
Registered students should access this functionality through their normal timetable or study planner.
Allow a public visitor to carry their generated timetable into a registered account with explicit consent.
Do not require them to enter all the same information again.
29. Focus timer and distraction-reduced study mode
Implement or improve a focus session capability.
Support:
* Pomodoro-style intervals.
* Custom focus duration.
* Custom break duration.
* Study activity association.
* Pause and resume.
* Minimal distraction mode.
* Optional sound notifications.
* Session completion.
* Accessible controls.
Provide a public focus timer page.
Inside StudyLC, connect the timer to relevant study sessions, subjects and tasks.
Do not equate timer duration with academic progress.
Track time separately from actual learning evidence.
Avoid features that punish students for missing streaks or encourage unhealthy amounts of study.

## EDU-I — MISTAKES AND LEARNING IMPROVEMENT

30. Automatic examination mistake tracker
Create a central mistake notebook integrated across the platform.
Mistakes can originate from:
* Examination questions.
* AI marking.
* Flashcard tests.
* Diagnostic tests.
* Mathematical practice.
* Diagram activities.
* Language practice.
* Recorded assessment feedback.
* Student-created mistake entries.
Each mistake should retain relevant context, including:
* Subject.
* Topic.
* Original activity.
* Question.
* Student answer.
* Correct answer or explanation.
* Type of mistake.
* Date.
* Source.
* Review status.
* Subsequent attempts.
Possible mistake categories include:
* Forgotten fact.
* Forgotten definition.
* Misunderstood concept.
* Incorrect formula selection.
* Arithmetic error.
* Algebraic error.
* Incorrect units.
* Significant figures error.
* Misread question.
* Incorrect examination technique.
* Missing explanation.
* Weak evaluation.
* Grammar error.
* Vocabulary error.
* Incorrect diagram.
* Time management problem.
Avoid automatically classifying ambiguous mistakes with unwarranted certainty.
Allow students to edit classifications.
Mistake-based revision
Provide actions such as:
* Review this mistake.
* Try a similar question.
* Create a flashcard.
* Add to the next revision session.
* Reattempt the original question.
* Practise the underlying skill.
Automatically detect recurring mistake patterns where sufficient evidence exists.
For example, if a student repeatedly applies the wrong SUVAT equation, recommend formula selection practice rather than merely showing more random mechanics questions.
Integration with flashcards
Create suggested flashcards from mistakes where appropriate.
Do not flood the student's decks with duplicates.
Use existing flashcard creation, deck organisation and autosave systems.
Require confirmation before substantial deck changes.
Preserve links back to the original question or activity.
31. Study effectiveness insights
Extend Insights to show the relationship between study activity and demonstrated learning.
Include useful information such as:
* Time spent by subject.
* Questions completed.
* Performance by topic.
* Recent retention.
* Repeated mistakes.
* Timed versus untimed performance.
* Progress across comparable assessments.
* Areas receiving little attention.
* Areas receiving substantial study without clear improvement.
Avoid implying causation merely because two metrics are correlated.
Do not present a student as inefficient based on a small quantity of evidence.
Recommend suitable changes to study activity when justified.



# VI — COURSEWORK, FUTURE PLANNING, LANGUAGES AND SUBJECT-SPECIFIC TOOLS

## EDU-K — CAO AND FUTURE PLANNING

37. CAO course eligibility checker
Extend the existing CAO planner.
Create a shared eligibility checking capability.
Use trustworthy course and admission requirement data from official sources.
Support relevant requirements such as:
* Minimum subject grades.
* Required subject levels.
* Required subjects.
* Matriculation requirements.
* Mathematics requirements.
* Language requirements.
* Course-specific conditions.
* Additional assessments where applicable.
Clearly distinguish:
* Minimum entry requirements.
* Historical CAO points.
* Predicted points.
* Current estimated eligibility.
* Actual admission decisions.
Historical points are not guaranteed future cut-offs.
Provide a public course eligibility checker.
Registered students should automatically receive information based on their selected subjects and available results.
If a student's eligibility cannot be determined, identify what needs to be verified.
Retain source links and last verification dates.
Do not scrape or reproduce proprietary course databases without appropriate permission.
38. Subject choice adviser
Develop a subject choice planning capability for students choosing Leaving Certificate subjects.
Support:
* Interests.
* Subjects currently studied.
* Preferred learning activities.
* Relevant strengths.
* Possible college interests.
* Course entry requirements.
* Subject assessment structures.
* Subject availability, if provided by the student or school.
Provide useful comparisons between subjects.
Explain why a particular subject might be relevant to a student's goals.
Do not discourage a student from a subject merely because they currently have weak results.
Distinguish subject suitability from likely points.
Avoid overconfident personality-based career recommendations.
Connect the adviser with the CAO planner.
Provide a public standalone subject choice interface backed by the same logic.
39. Course and points scenario planner
Allow students to explore hypothetical future scenarios.
Examples:
* What happens if I improve Mathematics from H3 to H2?
* Which of my selected courses currently appear to meet my subject requirements?
* Which requirements still need verification?
* What grade improvement would bring my estimated points closer to my target?
Use the result predictor, eligibility checker and points calculator.
Do not build separate duplicated calculation systems inside the AI assistant.

## EDU-M — COURSEWORK AND PROJECT MANAGEMENT

42. Coursework manager
Create a comprehensive coursework and additional assessment component management system.
Integrate it with the existing task system, subject pages, calendar and study planner.
Support:
* Subject.
* Examination cohort.
* Project title.
* Official assessment brief.
* Deadline.
* Assessment criteria.
* Relevant weighting.
* Project milestones.
* Research notes.
* Files.
* References.
* Data collection.
* Drafts.
* Progress tracking.
* Development logs.
* Teacher feedback.
* Personal reminders.
Use existing tasks wherever possible.
A coursework milestone should be linked to the task system rather than becoming an unrelated duplicate task.
Provide suitable templates for different project types, such as:
* Research investigations.
* Scientific investigations.
* Mathematical modelling projects.
* Geography investigations.
* History research projects.
* Economic research projects.
* Other applicable assessment formats.
Use actual subject and cohort requirements.
Do not assume every project has the same structure.
43. Coursework planning assistance
Allow a student to enter a deadline and receive a suggested project plan.
Potential stages include:
* Understand the brief.
* Develop a research question.
* Background reading.
* Plan an investigation.
* Collect data.
* Analyse results.
* Prepare graphs.
* Evaluate findings.
* Edit work.
* Verify references.
* Check assessment criteria.
* Prepare final submission.
Allow students to edit the proposed stages.
Integrate relevant tasks into their study timetable.
Distinguish completed work from self-reported progress.
Provide feedback on organisation and student-created work without generating prohibited assessed submissions.
44. Coursework development log
Create a chronological record of project development.
Allow students to record:
* Dates.
* Activities.
* Decisions.
* Problems encountered.
* Changes made.
* Results.
* Reflections.
* Relevant sources.
Support editing and appropriate export.
Do not imply that an automatically recorded log proves authenticity or compliance with examination regulations.
45. Coursework deadline calendar
Create a publicly accessible calendar of official coursework deadlines where verified and appropriate.
Allow students to filter by:
* Examination year.
* Subject.
* Assessment component.
Clearly distinguish official deadlines from school-specific or student-entered dates.
Inside the website, automatically display relevant deadlines based on the student's subjects.
Do not invent missing dates.
46. Bibliography and referencing generator
Create a shared referencing capability.
Support common reference types:
* Website.
* Book.
* Journal article.
* Report.
* Video.
* Official publication.
* Other supported source types.
Support Harvard referencing and other styles where reliably implemented.
Allow manual correction of source metadata.
Do not invent missing authors, publication dates or titles.
Provide:
* Individual reference generation.
* In-text citation formatting.
* Bibliography organisation.
* Copy.
* Export where supported.
Public visitors should be able to use the referencing generator without an account.
Registered students should be able to attach references directly to coursework projects and research notes.

## EDU-N — LANGUAGE LEARNING

47. AI oral examination simulator
Develop an oral examination practice capability.
Prioritise languages relevant to the website and Irish secondary-school examinations.
Support Irish, Spanish, French and German where curriculum and technical resources permit.
Design the system so additional languages can be added without rebuilding it.
Support Italian or other relevant languages when they are intentionally added to the platform's subject coverage.
Oral practice modes
Provide:
* Random questions.
* Topic-specific questions.
* Full mock oral.
* Short practice session.
* Follow-up questions.
* Conversation mode.
* Examiner-style practice.
* Difficult question practice.
Interaction
Where supported by the available audio infrastructure:
* Ask questions aloud.
* Allow the student to respond using a microphone.
* Transcribe the response.
* Ask relevant follow-up questions.
* Provide feedback.
Support a text-based alternative.
Support explicit microphone permissions.
Never record in the background without clear user awareness.
Feedback
Provide feedback on relevant dimensions such as:
* Communication.
* Vocabulary.
* Grammar.
* Relevance.
* Answer development.
* Fluency.
* Repeated mistakes.
Only assess pronunciation if the available technology can genuinely evaluate pronunciation from audio.
Do not infer pronunciation accuracy solely from a speech-to-text transcript.
Distinguish practice feedback from official examination marks.
AI costs
Offer a useful non-AI or low-cost practice mode using curated questions and text-to-speech.
Use AI for adaptive conversation where appropriate.
Do not assume the user's ChatGPT subscription provides API access to the website.
Use the existing website AI infrastructure or approved providers.
Integration
Add useful vocabulary to the existing wordbank through suggested actions.
Record relevant grammar mistakes.
Recommend follow-up oral practice.
Update subject learning evidence appropriately.
48. Sraith Pictiúr practice
Create an Irish oral picture sequence practice capability.
Use correctly sourced materials for the appropriate examination cohort.
Support:
* Picture sequence selection.
* Random selection.
* Timed preparation.
* Picture-by-picture description.
* Vocabulary practice.
* Student-created notes.
* Oral response recording.
* Follow-up questions.
* Self-assessment.
* AI feedback where appropriate.
Provide a public Sraith Pictiúr randomiser.
Inside StudyLC, integrate practice results with Irish revision and vocabulary.
Do not distribute copyrighted images without appropriate rights.
Do not present AI-generated substitute images as official examination materials.
49. Interactive listening comprehension trainer
Extend the existing examination paper and audio systems.
Bring together:
* Examination audio.
* Corresponding questions.
* Answer entry.
* Marking scheme.
* Relevant transcripts where lawfully available.
* Vocabulary.
* Review.
Support:
* Full examination playback.
* Section-based playback.
* Repeat section.
* Adjustable playback speed.
* Seek controls.
* Clear playback position.
* Optional transcript reveal.
* Optional translations.
* Independent practice.
* Exam-style mode with appropriate playback restrictions.
Do not require students to coordinate several unrelated files manually.
Allow students to review difficult segments after completing an attempt.
Use a consistent audio player integrated with the website's design.
Address existing audio playback reliability issues where they remain relevant.
50. Listening vocabulary diagnostics
Allow students to identify vocabulary that they:
* Did not recognise.
* Misheard.
* Misunderstood.
* Understood in writing but not in speech.
Suggest additions to existing vocabulary wordbanks.
Support listening-based flashcards.
Where sufficient evidence exists, recommend practice of recurring problematic words or expressions.
Do not generate unnecessary duplicate vocabulary decks.
51. Verb conjugation engine
Create a shared language conjugation capability.
Initially support relevant languages including Irish and Spanish, with an extensible architecture for French and German.
Support appropriate features for each language:
* Verb lookup.
* Tense selection.
* Person.
* Regular and irregular forms.
* Relevant examples.
* Grammar explanations.
* Conjugation tables.
* Practice questions.
* Reverse lookup where reliable.
Provide separate public entry pages for relevant languages.
Examples:
* /irish-verb-conjugator
* /spanish-verb-conjugator
* /french-verb-conjugator
* /german-verb-conjugator
Use validated linguistic data or suitable licensed resources.
Do not rely exclusively on AI-generated verb forms without validation.
Inside the website, integrate conjugation practice with vocabulary, oral practice, flashcards and mistake tracking.
52. Translation and grammar integration
Extend the existing translation functionality where appropriate.
Allow students to:
* Translate words and phrases.
* Explore alternative meanings.
* View relevant grammar.
* Inspect conjugations.
* Save useful vocabulary.
* Create practice questions.
* Review recurring mistakes.
Distinguish literal translation from contextually natural translation.
Do not treat one translation as the only possible correct answer.

## EDU-O — MATHEMATICS AND SCIENCE TOOL SYSTEM

53. Shared calculation infrastructure
The existing platform already includes numerous calculators.
Do not unnecessarily rebuild them as unrelated new tools.
Create or extend a shared mathematical infrastructure supporting:
* Safe expression parsing.
* Mathematical notation.
* Fractions.
* Exact values where appropriate.
* Numerical approximation.
* Units.
* Significant figures.
* Error handling.
* Equation solving.
* Graphing.
* Step-by-step explanations.
* Input validation.
Never use unsafe arbitrary JavaScript evaluation to process mathematical expressions.
Use tested mathematical libraries where appropriate.
Prioritise accuracy over visually impressive but unreliable output.
Allow calculator functionality to be embedded within subject lessons, questions, simulations and AI explanations.
54. Interactive graph plotter
Create an interactive graphing capability.
Support where feasible:
* Multiple functions.
* Adjustable axes.
* Zoom.
* Pan.
* Intersections.
* Roots.
* Turning points.
* Coordinate inspection.
* Function transformations.
* Adjustable parameters.
* Domain restrictions.
* Discontinuities.
* Relevant asymptotes.
Integrate with the existing whiteboard and graph flashcard systems.
Use shared graph components across mathematics, physics, economics and applied mathematics.
Create a public graphing calculator page.
Allow registered students to save graphs to relevant notes, cards or projects.
55. Differentiation calculator
Create a differentiation capability supporting curriculum-relevant expressions.
Provide:
* Derivative calculation.
* Step-by-step explanation.
* Identification of relevant differentiation rules.
* Simplification.
* Evaluation at a point.
* Tangent information.
* Graph comparison where useful.
Support:
* Polynomial functions.
* Product rule.
* Quotient rule.
* Chain rule.
* Relevant exponential functions.
* Relevant logarithmic functions.
* Relevant trigonometric functions.
Use validated symbolic or deterministic mathematical methods.
If an expression is unsupported, report that rather than inventing a derivative.
Integrate with the maths helper and graph plotter.
Provide a public differentiation calculator.
56. Integration calculator
Create a curriculum-appropriate integration capability.
Support where reliably implemented:
* Indefinite integration.
* Definite integration.
* Relevant polynomial expressions.
* Elementary functions.
* Substitution.
* Other curriculum-relevant methods.
Show steps and constants of integration where applicable.
Provide graph-based area demonstrations.
Distinguish signed integral from geometric area.
Integrate with mathematical practice and graphing.
Provide a public integration calculator.
57. Matrix calculator
Create a matrix calculation capability.
Support appropriate operations including:
* Addition.
* Subtraction.
* Scalar multiplication.
* Matrix multiplication.
* Transpose.
* Determinant.
* Inverse.
* Solving supported systems of linear equations.
Provide clear feedback for invalid dimensions and singular matrices.
Use exact arithmetic where practical.
Provide a public matrix calculator.
Integrate with the wider maths helper where relevant.
58. Probability distribution calculator
Extend the existing statistics calculator with distribution capabilities.
Support curriculum-relevant functionality such as:
* Binomial probabilities.
* Normal distribution probabilities where applicable.
* Expected value.
* Variance.
* Standard deviation.
* Cumulative probabilities.
Show meaningful visual distributions.
Allow students to change parameters interactively.
Explain the distinction between individual and cumulative probabilities.
Ensure correct treatment of boundaries and inclusive ranges.
Provide appropriate public tool pages.
59. Chemical equation balancer
Create a chemical equation balancing capability.
Use a reliable deterministic algorithm.
Support ordinary curriculum-relevant chemical formulas and equations.
Preserve chemical subscripts.
Balance coefficients rather than modifying chemical formulas.
Show:
* Original equation.
* Balanced equation.
* Element counts.
* Explanation.
* Relevant conservation principles.
Clearly identify unsupported or invalid inputs.
Integrate with the chemistry calculator and periodic table.
Provide a public chemical equation balancer.
60. Existing calculator improvements
Review the existing:
* Scientific calculator.
* Quadratic solver.
* Simultaneous equation solver.
* Trigonometry solver.
* SUVAT calculator.
* Statistics calculator.
* Chemistry calculator.
* Significant figures calculator.
* Unit converter.
* Formula book.
* Word counter.
Ensure they use consistent formatting, error handling and interaction patterns.
Where useful, integrate them into relevant learning activities.
For example:
* A projectile motion simulation should use the same kinematics calculation logic as the SUVAT calculator.
* A graphing activity should reuse the graph engine.
* A chemistry question should be able to open the periodic table in context.
* An essay workspace should use the existing word count functionality.
* Mathematical explanations should use the existing formula rendering and maths input tools.
Preserve existing public URLs.

## EDU-P — INTERACTIVE SUBJECT LEARNING

61. Shared simulation and diagram infrastructure
Develop or extend reusable components for educational simulations.
Support appropriate features such as:
* Adjustable parameters.
* Sliders.
* Numeric inputs.
* Play and pause.
* Reset.
* Step-by-step progression.
* Graphs.
* Labels.
* Legends.
* Measurement tools.
* Diagrams.
* Predictions.
* Observation recording.
* Assessed questions.
Prefer deterministic calculations.
Clearly explain assumptions and limitations.
Simulation results should correspond to the displayed mathematical model.
Do not create animations that are visually plausible but scientifically incorrect.
Simulations should support educational explanations and practice rather than merely entertaining students.
62. Physics circuit simulator
Create a curriculum-relevant electrical circuit learning tool.
Support appropriate circuit elements such as:
* Voltage sources.
* Resistors.
* Switches.
* Lamps represented by suitable models.
* Ammeters.
* Voltmeters.
* Connecting wires.
Start with reliable supported circuit topologies.
Support series and parallel circuits.
Allow students to vary resistance and voltage.
Display relevant quantities including:
* Current.
* Potential difference.
* Equivalent resistance.
* Power.
Clearly distinguish idealised circuit behaviour from real-world components.
Provide guided activities such as:
* Investigate Ohm's law.
* Compare series and parallel circuits.
* Predict current changes.
* Interpret voltage measurements.
Provide a public circuit simulator page.
Integrate with Physics topics, flashcards, examination questions and mastery evidence.
63. Ray diagram simulator
Create an interactive optics capability.
Support relevant optical configurations such as:
* Converging lenses.
* Diverging lenses.
* Object positions.
* Focal lengths.
* Principal rays.
* Image positions.
* Magnification.
* Real and virtual images.
Use correct optical conventions.
Handle special cases appropriately.
Allow students to predict an image before revealing the result.
Integrate a diagram practice mode.
Provide a public ray diagram simulator.
64. Physics virtual laboratory
Develop a collection of curriculum-mapped virtual experiments.
Prioritise experiments for which a meaningful and accurate simulation is feasible.
Potential experiments include:
* Measuring acceleration.
* Investigating Hooke's law.
* Investigating pendulum behaviour.
* Investigating Ohm's law.
* Investigating lens focal length.
* Investigating wave properties.
* Investigating relevant thermal behaviour.
Each experiment should include:
* Learning objective.
* Apparatus representation.
* Variables.
* Procedure.
* Interactive controls.
* Data collection.
* Results table.
* Graph where appropriate.
* Interpretation questions.
* Error and uncertainty discussion.
Label simulated data as simulated.
Do not encourage students to pass off virtual results as real coursework measurements.
Integrate with the relevant specification and examination questions.
65. Economics graph generator and simulator
Create a shared economics graphing capability.
Support curriculum-relevant models including:
* Supply and demand.
* Changes in supply.
* Changes in demand.
* Market equilibrium.
* Elasticity.
* Taxes.
* Subsidies.
* Price ceilings.
* Price floors.
* Consumer surplus.
* Producer surplus.
* Production possibility frontiers.
* Other models supported by the applicable specification.
Allow students to adjust parameters and observe changes.
Ensure graph behaviour and explanations are economically coherent under the specified model.
Support:
* Demonstration mode.
* Student graph drawing.
* Missing-curve activities.
* Labelling.
* Identifying incorrect graphs.
* Predicting changes.
* Explaining changes.
Integrate with existing graph flashcards.
Use the same graph engine in:
* Public economics graph generator.
* Economics lessons.
* Flashcards.
* Exam practice.
* AI explanations.
* Diagram assessment.
66. Biology diagram trainer
Develop a reusable interactive diagram learning capability.
Support relevant biology diagrams such as:
* Cell structures.
* Organ systems.
* DNA.
* Genetic crosses.
* Biological processes.
* Experimental apparatus.
* Other curriculum-relevant structures.
Provide modes including:
* Study labels.
* Hide labels.
* Identify structures.
* Drag labels.
* Select a structure.
* Complete a diagram.
* Explain a function.
* Identify missing components.
Use original, appropriately licensed or otherwise permitted diagrams.
Avoid scientifically incorrect AI-generated diagrams.
Where possible, use structured SVG diagrams with stable element identifiers.
Record practice outcomes by relevant topic.
Integrate incorrect labels with the mistake tracker.
67. Applied Mathematics simulator
Develop curriculum-appropriate mathematical modelling simulations.
Potential activities include:
* Projectile motion.
* Motion with adjustable initial conditions.
* Connected particles.
* Collisions.
* Relative motion where applicable.
* Differential equation models.
* Numerical approximation.
* Population models.
* Other appropriate models.
Use reliable mathematical calculations.
Provide:
* Adjustable variables.
* Animated visualisation.
* Mathematical equations.
* Graphs.
* Step-by-step explanation.
* Relevant predictions.
* Examination-style questions.
Clearly explain idealisations such as neglecting air resistance or assuming perfectly elastic collisions.
Integrate with the existing mathematics and SUVAT calculation engines.
Provide useful public simulation pages for specific topics.
68. Accounting worksheet generator
Create a structured accounting practice capability.
Use deterministic accounting rules and internally consistent generated data.
Support suitable curriculum-relevant worksheet types.
Allow students to:
* Complete accounts.
* Enter missing figures.
* Calculate totals.
* Classify entries.
* Review corrections.
* Generate additional practice.
Ensure generated exercises reconcile correctly.
Provide explanations for incorrect entries.
Support print-friendly practice worksheets.
Provide a public accounting worksheet generator.
Integrate with subject practice and mastery tracking where the relevant subject is supported.

## EDU-Q — MUSIC LEARNING

69. Music interval trainer
Create a curriculum-relevant music interval recognition capability.
Support:
* Ascending intervals.
* Descending intervals.
* Harmonic intervals.
* Adjustable difficulty.
* Selected interval categories.
* Repeat playback.
* Answer feedback.
Generate original practice audio using appropriate synthesis or licensed sounds.
Do not require an AI request to generate simple interval practice.
Support musical notation where appropriate.
Provide a public interval trainer.
Integrate with Music subject revision and learning evidence.
70. Music chord recognition trainer
Create a chord identification capability.
Support appropriate curriculum-relevant chord types.
Allow students to select practice difficulty.
Provide:
* Audio playback.
* Multiple-choice or supported written answers.
* Chord notation.
* Explanation.
* Repetition.
* Targeted practice on recurring errors.
Use generated original practice examples or appropriately licensed material.
Provide a public chord recognition tool.
71. Melody and rhythm dictation
Create interactive dictation practice.
Support:
* Melody playback.
* Rhythm playback.
* Adjustable length.
* Adjustable difficulty.
* Replay controls.
* Tempo selection where appropriate.
* Musical notation input.
* Answer comparison.
* Partial feedback.
Generate original examples with valid musical structures.
Integrate with the existing Music flashcard and audio infrastructure.
72. Cadence recognition trainer
Provide audio-based cadence recognition practice.
Support relevant cadence types and curriculum-appropriate examples.
Allow repeated listening and explanations.
Integrate with chord and harmony practice.
73. Set-work listening practice
Extend the existing Music flashcards and audio extract systems.
Support:
* Whole-piece analysis.
* Extract-based questions.
* Musical features.
* Melody.
* Rhythm.
* Harmony.
* Instrumentation.
* Texture.
* Structure.
* Other relevant analytical categories.
Reuse existing piece metadata, composer information, student analysis and audio attachments.
Do not build a parallel set-work database unless genuinely necessary.
Respect copyright and audio usage rights.
AI-generated questions should use relevant supplied extract information without inventing features that cannot be established.
Provide meaningful integration with Music examination practice.

## EDU-R — DIAGRAM AND SKILL PRACTICE

74. Shared diagram assessment capability
Extend the existing whiteboard and graph card infrastructure.
Support diagram-based activities across subjects.
Potential question types:
* Label a diagram.
* Complete a diagram.
* Draw a missing curve.
* Identify a diagram.
* Identify an incorrect feature.
* Match labels to structures.
* Explain a relationship.
* Draw a graph based on a written description.
Where diagrams have structured elements, use deterministic assessment of those elements.
For freehand drawings, use AI-assisted assessment where appropriate.
Clearly distinguish reliable structured assessment from uncertain visual interpretation.
Reuse drawing tools, rendering and assessment logic across subjects.
75. Formula identification and application practice
Extend the existing formula book.
Allow students to practise:
* Identifying an appropriate formula.
* Rearranging formulas.
* Understanding variables.
* Selecting units.
* Applying formulas.
* Checking dimensional consistency.
* Interpreting formula relationships.
Integrate with Mathematics, Physics, Chemistry and Applied Mathematics.
When a student repeatedly selects the wrong formula, recommend targeted formula selection practice.
Do not reduce conceptual learning to memorising formulas.



# VII — PUBLIC DISCOVERY, BRANDING, ANALYTICS AND DATA PROTECTION

## EDU-T — PUBLIC TOOLS AND SEARCH ENGINE DISCOVERY

80. Public-facing tool philosophy
Public tools are an important acquisition strategy.
A student should be able to discover a useful StudyLC or StudyJC tool through Google without already knowing the platform exists.
The public tool should provide a complete useful experience.
After the student receives value, provide a relevant invitation to use the wider website.
Examples:
* A grade prediction visitor can save their subjects and access automatic future predictions.
* An exam timetable visitor can create a personalised revision plan.
* A differentiation calculator visitor can practise related examination questions.
* A language conjugator visitor can save verbs to a vocabulary wordbank.
* A coursework planner visitor can save milestones to their study timetable.
* An examination question visitor can track mistakes and progress.
These invitations should be contextual.
Avoid generic intrusive registration pop-ups.
81. Public route inventory
Create or improve public entry points for the following capabilities where appropriate.
Use existing routes when they already exist.
Examination and study tools
* Examination question finder.
* Subject-specific examination question pages.
* Topic-specific examination question pages.
* Past papers.
* Custom practice paper builder.
* Exam time allocation calculator.
* Personalised exam timetable.
* Examination countdown.
* Study timetable generator.
* Study catch-up planner.
* Focus timer.
* Syllabus checklists.
Assessment and future planning tools
* Leaving Certificate grade calculator.
* Junior Cycle grade converter where appropriate.
* Marks-needed calculator.
* Leaving Certificate result predictor.
* CAO points calculator.
* CAO eligibility checker.
* Subject choice adviser.
* Relevant course planning tools.
Coursework and writing tools
* Coursework deadline calendar.
* Coursework planning interface.
* Essay planner.
* Bibliography generator.
* Word counter.
Language tools
* Irish oral practice.
* Spanish oral practice.
* French oral practice.
* German oral practice.
* Sraith Pictiúr randomiser.
* Listening comprehension practice.
* Irish verb conjugator.
* Spanish verb conjugator.
* French verb conjugator.
* German verb conjugator.
* Translation tool.
Mathematics and science tools
* Scientific calculator.
* Graphing calculator.
* Differentiation calculator.
* Integration calculator.
* Matrix calculator.
* Probability distribution calculator.
* Statistics calculator.
* Quadratic solver.
* Simultaneous equation solver.
* Trigonometry solver.
* SUVAT calculator.
* Chemistry calculator.
* Chemical equation balancer.
* Periodic table.
* Significant figures calculator.
* Unit converter.
* Formula book.
* Circuit simulator.
* Ray diagram simulator.
* Suitable virtual experiments.
* Applied Mathematics simulations.
Other subject tools
* Economics graph generator.
* Biology diagram practice.
* Accounting worksheet generator.
* Music interval trainer.
* Music chord recognition trainer.
* Melody and rhythm practice.
* Cadence practice.
Do not create multiple near-identical routes solely to target slightly different search phrases.
Only publish routes containing meaningful, accurate and useful functionality.
82. Public page SEO
Each meaningful public tool page should have:
* Unique descriptive title.
* Relevant meta description.
* Clear main heading.
* Accurate introductory explanation.
* Functional tool.
* Instructions.
* Appropriate examples.
* Relevant educational explanation.
* Useful FAQ where warranted.
* Relevant internal links.
* Appropriate canonical URL.
* Correct brand identity.
* Open Graph metadata.
* Appropriate social sharing metadata.
* Valid structured data where genuinely applicable.
* Accessible content.
Ensure that important public content is available to search engines in the initial response where practical.
Do not rely exclusively on JavaScript to insert every piece of meaningful page content or metadata.
Integrate with the existing public page rendering and Vercel routing systems.
83. StudyLC, StudyJC and hub branding
Ensure the correct website brand is used for the relevant domain and content.
Do not accidentally display StudyJC branding on the StudyLC domain or vice versa.
Preserve the SpeedyStudy hub where it remains part of the current deployment architecture.
Verify:
* Canonical URLs.
* Site names.
* Page titles.
* Favicon.
* Logo.
* Open Graph images.
* Sitemap URLs.
* Robots directives.
* Structured data.
* Internal links.
Do not assume that changing a browser title automatically changes Google's displayed search result title.
Search engines make their own indexing and presentation decisions.
Avoid misleading or unsupported structured data.
84. Sitemap and internal linking
Extend the existing sitemap generation.
Include only canonical, public and useful pages.
Exclude:
* Private dashboards.
* Account information.
* Personal predictions.
* Private flashcard decks.
* Personal coursework.
* Empty generated pages.
* Duplicate pages.
* Non-indexable utilities.
Use relevant internal links between educational capabilities.
For example:
A differentiation calculator page can link to:
* Graphing calculator.
* Integration calculator.
* Differentiation examination questions.
* Leaving Certificate Mathematics resources.
These links should genuinely help students.
Do not stuff pages with unnecessary keywords.
85. Public visitor data handover
Where appropriate, allow a public visitor to retain work when they create an account.
Examples:
* Generated study timetable.
* Selected subjects.
* Grade calculation.
* Result prediction.
* Saved practice questions.
* Coursework plan.
* Vocabulary.
* Tool configuration.
Use a privacy-preserving local or session-based mechanism.
Explain what information will be imported.
Require appropriate consent.
Validate all imported data.
Do not accidentally overwrite an existing account's data when a visitor signs into an existing account.
Provide suitable merge behaviour.

## EDU-U — ANALYTICS AND PRODUCT IMPROVEMENT

86. Analytics
Investigate the current analytics implementation, including PostHog or other existing infrastructure.
Extend it with useful, privacy-conscious product analytics.
Track relevant events such as:
* Public tool viewed.
* Tool interaction started.
* Tool successfully completed.
* Practice question started.
* Practice question completed.
* Diagnostic completed.
* Study recommendation viewed.
* Recommended session started.
* Recommended session completed.
* Feature discovered.
* Registration initiated.
* Public work imported.
* Feature request submitted.
* Internal search performed.
* Internal search returned no useful results.
Do not include unnecessary sensitive student information in event properties.
In particular, avoid sending:
* Full written answers.
* Coursework text.
* Private flashcard contents.
* Microphone recordings.
* Full AI conversations.
* Personal academic results.
* Identifiable information that is not needed for analytics.
Use aggregate or appropriately pseudonymous information where possible.
Review consent requirements and existing privacy settings.
87. Feature demand discovery
Create or extend a feature feedback system.
Allow students to:
* Suggest a feature.
* Report a problem.
* Explain what they were trying to accomplish.
* Vote for existing suggestions where appropriate.
Provide duplicate detection or grouping.
Allow administrators to review suggestions.
Avoid exposing private information.
If publicly visible suggestions are supported, include appropriate moderation and abuse controls.
Analyse internal searches to identify features students cannot find.
This should help guide future development based on actual demand rather than assumptions.
88. Product success metrics
Where practical, provide a private administrator-facing overview of useful product metrics.
Examples:
* Tool usage.
* Successful task completion.
* Repeat usage.
* Public-to-registered conversion.
* Feature discovery.
* Study activity completion.
* Error rates.
* Unsuccessful searches.
* Feature requests.
Clearly define metrics and measurement periods.
Do not treat raw page views as evidence that a feature improves learning.
Do not expose private student-level analytics to ordinary users.

## EDU-V — DATA MODEL AND SECURITY

89. Database investigation and design
Use the existing Supabase architecture.
Inspect all existing schemas before proposing changes.
Prefer extending suitable existing entities.
Conceptual entities that may be needed include:
* Curriculum versions.
* Curriculum topics.
* Learning outcomes.
* Examination questions.
* Question classifications.
* Marking scheme references.
* Question attempts.
* Assessment records.
* Assessment components.
* Mastery evidence.
* Topic mastery summaries.
* Mistake records.
* Revision recommendations.
* Guided study sessions.
* Study activities.
* Coursework projects.
* Coursework milestones.
* Project references.
* Oral practice attempts.
* Listening practice attempts.
* Simulation attempts.
* Prediction snapshots.
* Official examination dates.
* Course eligibility data.
* Feature feedback.
These are conceptual entities, not instructions to create one new table per item regardless of the current database.
Avoid unnecessary duplication.
Use stable identifiers.
Preserve links to original records.
Document ownership, validation, source and lifecycle of important data.
90. Data integrity
Pay particular attention to protecting existing flashcard and study data.
Previous issues have demonstrated the importance of reliable state management and recovery.
Implement appropriate safeguards such as:
* Schema validation.
* Transactional operations where possible.
* Targeted updates rather than complete state replacement.
* Version tracking.
* Conflict detection.
* Safe merge behaviour.
* Idempotent operations.
* Autosave.
* Recovery mechanisms.
* Explicit error reporting.
* Soft deletion where appropriate.
* Undo for suitable actions.
* Audit trails for important mutations.
Do not treat empty or partially loaded state as confirmation that a user has no data.
Do not overwrite a populated server-side record with an empty local record because a request failed.
Do not silently discard unsaved drafts.
If syncing fails, preserve work and communicate the failure.
91. Security and permissions
Enforce appropriate row-level security and server-side validation.
Students must only be able to access data they are authorised to access.
Public endpoints must not expose:
* Private flashcards.
* Private assessment results.
* Private predictions.
* Student coursework.
* Personal study schedules.
* AI conversations.
* Account information.
Do not place privileged Supabase keys, service-role credentials or AI provider secrets in frontend code.
Validate uploads.
Use appropriate file size limits.
Apply rate limiting to expensive or abuse-prone public services.
Treat uploaded content, examination documents, external websites and AI-generated text as untrusted data.
92. Privacy and young users
Many users will be minors.
Apply privacy-by-design principles.
Minimise unnecessary collection and retention of personal information.
In particular:
* Microphone access must be explicit.
* Audio recording must be clearly indicated.
* Uploaded answers must be protected.
* Coursework must remain private by default.
* Predicted grades must remain private.
* Sharing must be deliberate.
* Analytics should avoid unnecessary personal information.
* Data deletion and account controls must behave predictably.
Review applicable privacy and child-protection requirements.
Do not claim legal or regulatory compliance without appropriate verification.
93. Database migrations
All database changes must use appropriate version-controlled migrations.
Do not destructively modify the production database as an exploratory action.
Avoid migrations that invalidate existing data.
Where backfills are necessary:
* Make them recoverable.
* Prefer idempotent scripts.
* Process appropriate batches.
* Record failures.
* Validate results.
* Avoid excessive production load.
Provide rollback or recovery guidance for risky changes.
Do not execute production migrations without the appropriate authorisation.

## EDU-W — PERFORMANCE AND RELIABILITY

94. Performance
The expansion must not make the website slow.
Do not load every simulation, question dataset, calculator library and curriculum specification during initial startup.
Use appropriate:
* Lazy loading.
* Code splitting where compatible.
* Pagination.
* Indexed database queries.
* Cached reference data.
* Efficient rendering.
* On-demand PDF processing.
* On-demand audio loading.
* Request cancellation.
* Debouncing.
* Incremental calculations.
Preserve the usefulness and speed of public tool pages.
Avoid requiring authentication or an unnecessary database request to perform a simple local calculation.
95. Mobile and PWA support
Preserve existing mobile functionality.
Do not assume that the mobile app should become a complete copy of the desktop website.
Respect the current product decisions around the mobile experience.
Nevertheless, public educational tools and appropriate learning activities should work well on mobile browsers.
Pay particular attention to:
* Audio.
* Oral practice.
* Flashcards.
* Examination question viewing.
* Mathematical input.
* Graph interactions.
* Touch controls.
* Autosave.
* Small-screen navigation.
* Offline behaviour where supported.
Do not break existing service worker caching, PWA installation or update behaviour.
96. Error handling
Every major feature should handle:
* Loading.
* No available data.
* Incomplete data.
* Failed request.
* Offline conditions.
* Unsupported browser features.
* Invalid input.
* Insufficient evidence.
* AI unavailability.
* Permission failures.
* Synchronisation conflicts.
Provide understandable messages.
Do not fail silently.
Do not replace errors with invented data.

## ARCH-11 — SECURITY

35. Preserve and improve security boundaries
Inspect the existing application's security model.
Maintain:
* Supabase Row Level Security.
* Existing authentication requirements.
* Existing account ownership checks.
* Existing authorisation rules.
* Existing Content Security Policy.
* Existing API restrictions.
* Existing privacy controls.
Do not weaken security to make migration easier.
Ensure that:
* Service-role credentials never enter the frontend bundle.
* Private API keys never enter the frontend bundle.
* User data remains isolated between accounts.
* AI-generated content is treated as untrusted.
* Imported content is treated as untrusted.
* User-provided HTML is sanitised where applicable.
* URL inputs are validated where appropriate.
* Uploaded files are handled safely.
* Privileged actions require appropriate authorisation.
* Errors do not expose secrets.
Avoid unnecessary use of dangerouslySetInnerHTML.
Where rich HTML rendering is required, use an appropriate sanitisation strategy.
Do not use arbitrary JavaScript execution for imported or AI-generated content.
Inspect existing CSP settings and make any necessary Vite or React compatibility changes narrowly rather than disabling CSP globally.
36. Environment variables
Establish a clear environment variable configuration.
Document:
* Required public environment variables.
* Required server-side environment variables.
* Their purposes.
* Where they are configured.
* Which environments require them.
Provide an appropriate example environment file without secret values.
Remember that Vite frontend environment variables included in client code are publicly accessible.
Do not move secret server-side credentials into variables exposed by the frontend build.
Preserve existing Supabase Edge Function secrets and server-side configurations.

## ARCH-12 — PERFORMANCE

37. Improve application loading architecture
One of the benefits of the migration should be the ability to avoid loading the entire website for every individual page.
Implement appropriate code splitting.
Lazy-load substantial feature modules where beneficial.
Examples include:
* Flashcards.
* Exam paper viewers.
* Insights.
* Course specifications.
* Sparky.
* Large educational tools.
* Media processing functionality.
Do not automatically lazy-load every tiny component if that creates unnecessary complexity or too many network requests.
Measure and document the impact.
38. Optimise resource usage
Ensure that:
* Heavy dependencies load only when needed.
* Shared dependencies are not unnecessarily duplicated.
* Charts are correctly disposed of.
* PDF viewers release unused resources.
* Audio players behave predictably.
* Timers are cleaned up.
* Event listeners are cleaned up.
* Network requests are not duplicated unnecessarily.
* Large lists remain responsive.
* Images and media are loaded appropriately.
* Unrelated state changes do not cause unnecessary expensive rendering.
* Background tasks do not multiply when navigating between pages.
Use memoisation where it provides demonstrated value.
Do not indiscriminately wrap every component in memoisation.
Consider list virtualisation for genuinely large collections where appropriate.
39. Establish performance measurements
Record a baseline where practical before migration.
Measure relevant indicators such as:
* Initial JavaScript bundle size.
* Initial page load.
* Public calculator load.
* Application startup.
* Flashcard library rendering.
* Navigation responsiveness.
* Memory usage where practical.
* Number of network requests.
* Existing application build size.
Compare representative results after migration.
Use consistent test conditions.
Do not claim performance improvements without evidence.
The primary goal is maintainability and reliability, but the new architecture should avoid unnecessary performance regressions.

## UI-G — SECURITY, RELIABILITY AND PERFORMANCE

10. Security requirements
Treat all AI-generated content, user-supplied content and imported content as untrusted.
Implement:
* Strict schema validation.
* Component allowlists.
* Property validation.
* HTML sanitisation.
* Safe URL validation.
* Appropriate content length limits.
* Limits on nested component depth.
* Limits on total component count.
* Limits on chart data size.
* Limits on simulation complexity.
* Safe mathematical expression parsing.
* Appropriate Content Security Policy compatibility.
Do not allow interactive configurations to:
* Execute arbitrary JavaScript.
* Access authentication tokens.
* Read unrelated user data.
* Modify application state outside their permitted scope.
* Perform privileged Supabase operations.
* Access other users' information.
* Initiate arbitrary network requests.
* Delete user data.
* Send messages or perform external actions without explicit permission.
Never expose API keys or service-role credentials to the browser.
Preserve existing Supabase Row Level Security protections.
11. Data protection
StudyLC has valuable existing user-generated data.
Treat the protection of that data as a critical requirement.
Do not:
* Delete existing flashcards.
* Replace saved study state with incomplete defaults.
* Overwrite existing data with demonstration data.
* Introduce conflicting storage systems.
* Change database schemas unnecessarily.
* Remove existing recovery mechanisms.
* Reset spaced repetition history.
* Lose unsaved edits.
* Automatically publish private content.
Any required database migration must be documented, backward-compatible where practical and tested before production use.
Avoid destructive migrations.
Use demonstration data only within the component playground or explicitly labelled examples.
12. Performance
The component library must not significantly slow down ordinary StudyLC pages.
Implement:
* Lazy loading of heavy visualisation libraries.
* Reuse of loaded dependencies.
* Efficient DOM updates.
* Debounced expensive operations.
* Animation frame scheduling where appropriate.
* Cleanup of chart instances.
* Cleanup of canvas animations.
* Cleanup of timers and event listeners.
* Pausing unnecessary offscreen animations.
* Reasonable limits on large datasets.
* Responsive resizing.
* Efficient rendering on mobile devices.
Do not load Three.js, advanced graph libraries or large simulation resources on pages that do not use them.
Ensure that ordinary flashcard reviewing remains fast.
Check service-worker caching and update behaviour.
Avoid a situation where users receive incompatible cached versions of the application and component library.
13. Accessibility
Follow WCAG 2.2 AA principles where applicable.
Ensure:
* Appropriate colour contrast.
* Visible keyboard focus.
* Accessible labels.
* Keyboard navigation.
* Semantic HTML.
* Screen-reader compatibility.
* Accessible dialog focus management.
* Reduced-motion support.
* Alternatives to drag-only interactions.
* Text alternatives for important graphics.
* Numerical summaries for charts where useful.
* Clear error messages.
* Controls that do not rely solely on colour.
Interactive experiences should remain understandable even when some visual features are unavailable.



# VIII — TESTING, DOCUMENTATION, WORKSTREAM CHECKPOINTS AND DELIVERY

## ARCH-13 — TESTING INFRASTRUCTURE

40. Establish automated testing before major migration
Create a testing foundation early.
Where practical, establish regression tests against the existing application before replacing major features.
The purpose is to verify that migrated functionality behaves equivalently.
Create:
* Unit tests.
* Integration tests.
* Browser-based end-to-end tests.
* Visual regression tests where practical.
* Runtime validation tests.
Use synthetic, anonymised or otherwise safe test data.
Do not run destructive tests against production user records.
Do not expose private user data in committed test fixtures.
41. Unit tests
Prioritise important business logic.
Examples include:
* Spaced repetition calculations.
* Flashcard scheduling.
* Data normalisation.
* Study scheduling.
* Timetable calculations.
* Date handling.
* Flashcard ID preservation.
* Flashcard import parsing.
* Flashcard recovery comparisons.
* Merge and conflict logic.
* Analytics calculations.
* Mathematical functions.
* Existing calculator operations.
* Course specification data processing.
* AI response parsing.
Where possible, compare migrated functions with representative outputs from the original implementation.
42. Integration tests
Test interactions between important modules.
Examples include:
* Flashcard editor and draft persistence.
* Flashcard library and storage.
* Testing session and review scheduling.
* Planner and calendar state.
* Authentication and user data initialisation.
* Synchronisation and local persistence.
* AI response handling and conversation state.
* Community data and personal deck ownership.
* Course specification analysis and insights.
Use appropriate mocks or isolated test environments for external services.
43. End-to-end tests
Create browser tests covering important user journeys.
Include:
* Opening the public homepage.
* Opening public educational tools without authentication.
* Account login using an appropriate test environment.
* Opening the study dashboard.
* Navigating between major features.
* Creating a flashcard deck.
* Creating cards.
* Editing cards.
* Recovering an unsaved draft.
* Reviewing flashcards.
* Starting a test.
* Saving a test session.
* Resuming a test session.
* Creating a study task.
* Creating a planner event.
* Opening exam papers.
* Opening marking schemes.
* Using relevant AI functionality through safe test arrangements.
* Changing theme.
* Using mobile navigation.
* Refreshing authenticated pages.
* Directly opening public routes.
Test both desktop and mobile viewport sizes.
Where possible, test Chromium, Firefox and WebKit.
Remember that Playwright WebKit testing is useful but does not completely replace testing an installed PWA on a real iPhone.
44. Data integrity regression tests
Create dedicated tests for known high-risk scenarios.
Test that:
* Loading failures do not overwrite existing user data.
* Empty defaults do not replace saved flashcards.
* A malformed deck does not crash the entire library.
* Existing IDs are preserved.
* Unsaved flashcards can be recovered.
* A stale asynchronous response cannot overwrite newer data.
* Multiple browser tabs do not cause uncontrolled conflicting writes.
* Authentication changes do not expose another account's data.
* Offline changes are preserved.
* Synchronisation failures are handled safely.
* Existing stored data formats remain readable.
* Community recovery does not destroy newer personal versions.
* Existing spaced repetition history remains intact.
45. Build and code quality checks
Provide commands for:
* Development.
* Production build.
* Type checking.
* Linting.
* Unit testing.
* Integration testing.
* End-to-end testing.
* Production preview.
For example:
npm install
npm run dev
npm run build
npm run preview
npm run typecheck
npm run lint
npm run test
npm run test:e2e
Adapt the actual commands to the repository.
Ensure the package scripts are correctly defined.
Commit a consistent dependency lockfile.
Use reproducible installations in automated environments.
Establish appropriate automated CI checks through GitHub Actions or the existing CI infrastructure.
The application should not pass development verification solely because the browser initially displays a page.

## UI-J — TESTING AND ACCEPTANCE CRITERIA

16. Required testing
Test each component family independently.
Test:
* Default configuration.
* Alternative configurations.
* Empty data.
* Invalid data.
* Loading states.
* Error states.
* Disabled states.
* Light mode.
* Dark mode.
* Narrow containers.
* Mobile layouts.
* Desktop layouts.
* Keyboard navigation.
* Touch interactions.
* Multiple simultaneous instances.
* Component removal and recreation.
* State updates.
* Resource cleanup.
Test combined experiences where components share state.
Test that:
* Sliders update graphs immediately.
* Simulation controls work correctly.
* Charts update without unnecessary reinitialisation.
* Dialogs do not destroy unsaved work.
* Multiple experiences do not interfere with each other.
* Invalid AI configurations fail gracefully.
* Unsupported components cannot be executed.
* Unsafe expressions are rejected.
* Existing website functionality remains operational.
Run available automated tests and add appropriate tests for the new infrastructure.
Use browser-based testing where available.
Do not claim that a component is complete merely because its HTML exists.
17. Acceptance criteria
The project should only be considered complete when:
1. All 50 component families have functioning implementations.
2. All 50 have working demonstrations in the component playground.
3. Components are genuinely reusable.
4. Components share consistent visual styling.
5. Light and dark mode work.
6. Components adapt to mobile and desktop.
7. Existing user data is preserved.
8. Existing website functionality remains operational.
9. The component registry is documented.
10. The AI renderer validates configurations.
11. Approved components can share interactive state.
12. Mathematical calculations are correct.
13. Heavy dependencies are loaded efficiently.
14. Components clean up their resources.
15. Accessibility requirements have been addressed.
16. The developer playground allows design experimentation.
17. Future coding agents have clear development instructions.
18. The infrastructure supports future components and models.
19. No arbitrary AI-generated code is executed in the main application.
20. Known limitations and unfinished functionality are explicitly documented.
Do not mark partially implemented components as complete.

## EDU-X — TESTING AND ACCEPTANCE CRITERIA

97. Automated testing
Add appropriate automated tests for shared educational logic.
Prioritise:
* Grade conversion.
* CAO points calculation.
* Assessment weighting.
* Marks-needed calculations.
* Result prediction.
* Course eligibility.
* Study scheduling.
* Mastery aggregation.
* Question selection.
* Mathematical calculations.
* Chemical equation balancing.
* Relevant simulation calculations.
* Data validation.
* State merging.
* Recovery behaviour.
* Permission boundaries.
Use known expected values.
Test boundary cases and invalid inputs.
Validate important mathematical and scientific outputs against trusted reference examples.
98. Integration testing
Test complete student workflows.
Workflow 1 — Public result prediction
1. A visitor opens the public result predictor.
2. They enter subjects and recent results.
3. The tool calculates an appropriate estimate.
4. They create or access an account.
5. They explicitly choose to import the information.
6. Relevant information appears in their assessment records.
7. The integrated predictor uses the same shared service.
8. Later assessment results update the prediction.
Workflow 2 — Examination practice
1. A student selects a weak topic.
2. The question finder selects suitable questions.
3. The student answers a question.
4. The answer is assessed.
5. A relevant mistake is recorded or suggested.
6. Topic evidence updates.
7. Future study recommendations adapt.
8. The student can review the original question and marking scheme.
Workflow 3 — Intelligent study session
1. A student enters their available time.
2. The system retrieves their relevant study information.
3. A realistic session is recommended.
4. Existing flashcards and examination questions are used.
5. Completed activities are recorded.
6. Interrupted work can be resumed.
7. The system recommends the next appropriate activity.
Workflow 4 — Coursework
1. A student selects a subject and project.
2. Relevant verified requirements appear.
3. They create milestones.
4. Milestones appear in the existing task system.
5. Relevant time is allocated in the planner.
6. Research references are attached.
7. Drafts and notes are safely saved.
8. Progress is reflected across the website.
Workflow 5 — Language practice
1. A student completes an oral or listening activity.
2. Feedback identifies relevant vocabulary or grammar.
3. Suggested wordbank entries appear.
4. The student approves additions.
5. Existing flashcard systems support revision.
6. Relevant learning evidence is updated.
Workflow 6 — Subject simulation
1. A student opens a relevant simulation.
2. They adjust parameters.
3. The simulation responds accurately.
4. They complete an associated question.
5. Appropriate evidence is recorded.
6. Follow-up examination practice is available.
Workflow 7 — Examination timetable
1. A student selects subjects.
2. Their official examination timetable is generated.
3. Dates appear in the registered planner.
4. Revision recommendations consider approaching examinations.
5. Changes to verified official data propagate appropriately.
Workflow 8 — AI assistant
1. A student asks about a relevant aspect of their progress.
2. The AI retrieves the appropriate shared service result.
3. It explains the result accurately.
4. It does not invent missing evidence.
5. Suggested actions use validated application functions.
6. Destructive operations require confirmation.
99. Regression testing
Before considering any stage complete, test existing features.
In particular:
* Authentication.
* Navigation.
* Flashcard loading.
* Flashcard editing.
* Flashcard autosave.
* Flashcard recovery.
* Community decks.
* Smart tests.
* Music audio.
* Examination papers.
* Marking scheme viewer.
* Saved answers.
* Timetable.
* Tasks.
* AI assistant.
* Maths helper.
* Public tools.
* Mobile.
* StudyLC branding.
* StudyJC branding.
* Service workers.
* Cross-device synchronisation.
Do not consider a new feature successful if it breaks an existing one.
100. Definition of done
A feature is not complete merely because a page or button exists.
A completed feature should:
* Perform its intended functionality.
* Use appropriate shared services.
* Integrate with relevant existing systems.
* Preserve user data.
* Handle errors.
* Work on appropriate screen sizes.
* Meet relevant accessibility requirements.
* Respect privacy and permissions.
* Use verified educational information where required.
* Have appropriate tests.
* Have meaningful empty states.
* Avoid unnecessary duplication.
* Provide public access where specified.
* Have useful SEO metadata where public.
* Be documented sufficiently for future maintenance.
Do not add non-functional placeholders, fictional statistics, fabricated predictions or buttons that do nothing.
If an external dependency or missing data prevents full implementation, provide a safe useful partial implementation, clearly document the limitation and keep unfinished functionality appropriately labelled or disabled.

## ARCH-15 — GIT AND DEPLOYMENT

57. Work safely with Git
Before making changes:
* Inspect the active branch.
* Inspect uncommitted changes.
* Inspect recent commits.
* Determine the production deployment branch.
* Identify existing unrelated work.
Do not assume main is currently the production branch.
Do not overwrite unrelated changes.
Do not perform a destructive reset.
Do not force-push.
Create an appropriately named development branch for the migration.
For example:
architecture/react-typescript-migration
Use a different branch name if necessary to avoid conflicts.
Preserve an appropriate Git reference to the original working application.
Make logical, reviewable commits.
Separate major architectural changes into meaningful commits.
Keep the development branch in a verifiable state at migration checkpoints.
Do not merge into the production branch without my approval.
58. Vercel deployment
Inspect the existing deployment architecture.
Configure Vercel appropriately for the new build system.
Ensure correct:
* Build commands.
* Dependency installation.
* Output directory.
* Framework configuration.
* Environment variables.
* Public assets.
* Rewrites.
* Redirects.
* SPA navigation fallbacks.
* Public HTML entry points.
* Authentication callbacks.
* PWA resources.
Avoid a catch-all rewrite that accidentally serves application HTML in place of static files, verification files, service workers or public tool pages.
Preserve existing deployment domains and URL compatibility.
Where possible, use a preview deployment for testing.
Do not change production deployment settings without approval.
If manual Vercel configuration is necessary, provide exact instructions.
59. Rollback strategy
Create a clear rollback plan.
The original application should remain recoverable through Git and the existing deployment infrastructure.
Consider:
* Frontend version rollback.
* Service-worker version compatibility.
* Data compatibility between old and new versions.
* Changes to persisted local state.
* Changes to database schemas, if any.
* Authentication compatibility.
Avoid changes that make a frontend rollback unsafe because the previous version can no longer read user data.
Where data format changes are necessary, prefer backward-compatible approaches.

## ARCH-16 — DEVELOPER DOCUMENTATION

60. Create comprehensive architecture documentation
Create or update appropriate documentation files.
Include:
Architecture overview
Explain:
* Why the migration was performed.
* The chosen technology stack.
* The application structure.
* Feature boundaries.
* Shared components.
* Application state.
* Data flow.
* Persistence.
* Authentication.
* Synchronisation.
* Public routing.
* Mobile architecture.
* Backend integration.
Development guide
Explain:
* How to install dependencies.
* How to start the application locally.
* How to build it.
* How to run tests.
* How to configure environment variables.
* How to debug issues.
* How to add features.
* How to add components.
* How to add routes.
* How to add services.
* How to add typed data models.
Data model documentation
Explain:
* Existing data structures.
* Sources of truth.
* Data storage locations.
* Persistence formats.
* Compatibility requirements.
* Validation.
* Synchronisation.
* Recovery behaviour.
Deployment guide
Explain:
* Vercel configuration.
* Build commands.
* Preview deployments.
* Production deployment.
* Environment variables.
* Service-worker updates.
* Public routes.
* Rollback.
Migration documentation
Record:
* Feature inventory.
* Migration phases.
* Architectural decisions.
* Completed work.
* Remaining work.
* Known limitations.
* Legacy compatibility requirements.
* Testing evidence.
61. Create or update AGENTS.md
Create or update a permanent AGENTS.md file with instructions for future Codex sessions and other AI coding agents.
The instructions should explain that StudyLC now uses a modular React and TypeScript architecture.
Include rules such as:
1. Inspect the relevant feature module before modifying code.
2. Do not recreate the old single-file architecture.
3. Do not place all functionality inside App.tsx.
4. Keep business logic separate from presentation.
5. Use existing shared components before creating new ones.
6. Use existing services for authentication, storage and synchronisation.
7. Do not introduce competing data stores.
8. Preserve existing user data and IDs.
9. Use TypeScript types appropriately.
10. Validate external and persisted data at appropriate boundaries.
11. Do not use any merely to bypass errors.
12. Avoid unrelated global state.
13. Avoid circular dependencies.
14. Preserve existing public URLs and SEO.
15. Support desktop and mobile.
16. Preserve intentional mobile-specific behaviour.
17. Maintain accessibility.
18. Clean up timers, listeners and external resources.
19. Run relevant tests after changes.
20. Run type checking and production builds.
21. Document significant architectural decisions.
22. Do not introduce unnecessary dependencies.
23. Do not expose credentials.
24. Do not perform destructive database changes.
25. Protect unsaved work.
26. Do not replace existing advanced features with simplified alternatives.
27. Preserve functional parity unless a change is explicitly requested.
28. Follow the established styling architecture.
29. Use feature-specific regression tests.
30. Keep changes appropriately scoped.
Ensure these instructions reflect the actual completed architecture.
Preserve any existing valid project-specific instructions.

## UI-H — DEVELOPMENT DOCUMENTATION

14. Create permanent developer documentation
Create or update an AGENTS.md file in the repository.
This file should instruct future coding agents to use the StudyLC design system and reusable components when developing new features.
Include rules such as:
* Reuse existing components before creating new ones.
* Use shared design tokens.
* Do not introduce unrelated styling conventions.
* Do not duplicate existing component functionality.
* Do not introduce unnecessary dependencies.
* Preserve existing application architecture and data.
* Add new reusable components to the component registry.
* Add working examples to the component playground.
* Support light and dark mode.
* Test mobile layouts.
* Validate AI-generated configurations.
* Do not execute arbitrary AI-generated code.
* Document component properties and usage.
* Maintain accessibility.
* Clean up resources when components are removed.
Create comprehensive technical documentation covering:
* Design tokens.
* Component architecture.
* All 50 component families.
* Component properties.
* Component registration.
* State binding.
* Event handling.
* AI configuration schemas.
* Mathematical model registration.
* Adding new simulations.
* Adding new chart types.
* Styling conventions.
* Security restrictions.
* Testing.
* Deployment.
* Troubleshooting.
Include realistic code examples.
The documentation should allow a future Codex session to understand and use the infrastructure without needing to read the entire application source code.

## ARCH-18 — ACCEPTANCE CRITERIA

64. Completion requirements
Do not consider the migration complete until the following requirements have been met; explicitly identify any outstanding item and do not claim readiness when it is outstanding.
Architecture
* The application uses React.
* Newly migrated application code uses TypeScript.
* Vite provides the development and production build system.
* The main HTML entry point is no longer an enormous application implementation.
* Application functionality is separated into feature modules.
* Shared functionality is reusable.
* Business logic is separated from presentation.
* Data services have clear responsibilities.
* State ownership is documented.
* Unnecessary global dependencies have been removed.
* Temporary legacy compatibility layers are documented.
Functional parity
* Every existing feature has been inventoried.
* Existing major features remain operational.
* Existing minor interactions remain accounted for.
* Existing data formats remain compatible.
* Existing user workflows remain available.
* Existing advanced functionality has not been silently simplified.
* No known functionality has been removed merely to facilitate migration.
Data protection
* Existing user accounts remain compatible.
* Existing flashcards remain compatible.
* Existing deck and card IDs are preserved.
* Existing review histories are preserved.
* Existing planning data remains compatible.
* Existing recovery mechanisms are preserved.
* Unsaved work is protected.
* Loading errors cannot silently overwrite saved information.
* Production data has not been modified by destructive migration tests.
Visual parity
* The existing appearance is substantially preserved.
* Dark mode works.
* Desktop layouts work.
* Mobile layouts work.
* Existing responsive behaviour is preserved.
* Important interaction states remain functional.
Public website
* Existing public URLs work.
* Existing indexed tool pages remain accessible.
* Existing metadata is preserved.
* Existing canonical URLs are correct.
* Public tools remain available without authentication.
* Search verification is preserved.
* Public routes expose appropriate meaningful content.
* The favicon and branding remain correct.
Mobile and PWA
* The existing mobile route works.
* Mobile flashcard reviewing works.
* Mobile testing works.
* Existing synchronisation behaviour is preserved.
* PWA installation configuration works.
* Service-worker updates are handled safely.
* Offline behaviour is appropriately preserved.
Quality and security
* Production builds succeed.
* Type checking succeeds for migrated code.
* Automated tests are implemented.
* Important regression tests pass.
* Existing security boundaries remain intact.
* Secret credentials are not exposed.
* Performance is measured where practical.
* Resource cleanup has been addressed.
* Accessibility has been considered.
* Deployment and rollback procedures are documented.
Documentation
* The architecture is documented.
* Feature ownership is documented.
* The development workflow is documented.
* Data formats are documented.
* Deployment instructions are documented.
* Migration status is recorded.
* Known limitations are recorded.
* AGENTS.md reflects the new architecture.

## ARCH-20 — EXECUTION AND PROGRESS TRACKING

66. Maintain a persistent migration tracker
Because this is a substantial project, create a durable progress tracker within the repository.
For example:
docs/migration/progress.md
Record:
* Current migration phase.
* Completed tasks.
* Tasks in progress.
* Outstanding tasks.
* Feature migration status.
* Test status.
* Known bugs.
* Blockers.
* Architectural decisions.
* Current branch.
* Relevant commits.
* Recommended next tasks.
Use explicit statuses such as:
* Not started.
* Audited.
* In progress.
* Implemented.
* Partially verified.
* Verified.
* Blocked.
* Complete.
Do not mark a feature as complete simply because its files have been created.
Ensure the progress tracker is updated as implementation progresses.
The tracker must allow a future Codex session to continue the migration without requiring me to repeat these instructions.
67. Handle the project across multiple coding sessions if necessary
This is a large project.
Do not sacrifice correctness or remove functionality simply to complete it within one coding session.
If the available session cannot reasonably complete the full migration:
* Complete a coherent implementation phase or checkpoint.
* Keep the repository in a consistent state.
* Run relevant tests.
* Update the persistent migration tracker.
* Commit appropriate verified changes.
* Document exactly what remains.
* Identify the next implementation task.
Subsequent sessions should continue from the existing progress tracker rather than starting the migration again.
Do not repeatedly spend entire sessions re-planning work that has already been planned and documented.
Do not stop after creating a project proposal unless a genuine blocker prevents implementation.
68. Make reasonable engineering decisions independently
Use the repository audit to resolve implementation details.
Do not repeatedly ask me to choose between technical options that can reasonably be evaluated from the code.
Make appropriate engineering decisions based on:
* Existing architecture.
* Data safety.
* Maintainability.
* Reliability.
* Performance.
* Compatibility.
* Security.
* Migration complexity.
Document significant decisions.
Ask for approval before:
* Production deployment.
* Destructive operations.
* Significant irreversible data changes.
* Unavoidable removal of functionality.
* Material changes to the agreed project scope.
If you discover that a particular requirement cannot be satisfied safely, document the blocker and propose an appropriate solution.

## UI-I — IMPLEMENTATION STRATEGY

**Workstream sequencing note:** Use the following detailed checkpoints within the governing master phase sequence in §0.6. They are not independent instructions to restart the project or introduce a competing architecture.

15. Work in carefully controlled phases
This is a substantial project. Do not attempt to make one enormous, untested change to the production website. Use these workstream phases within the governing master sequence.
Phase 1 — Repository audit and architecture
* Inspect the repository.
* Identify the production branch.
* Document existing architecture.
* Identify reusable existing functionality.
* Determine appropriate dependencies.
* Establish the component architecture.
* Create an implementation checklist.
* Identify integration and security risks.
Phase 2 — Design foundation
* Create shared design tokens.
* Implement typography.
* Implement colours and themes.
* Standardise spacing and borders.
* Establish icons and animations.
* Build the initial component playground.
Phase 3 — Core interface components
Implement components 01–18.
Ensure all controls, containers, menus, dialogs and feedback components function correctly.
Phase 4 — Data visualisations
Implement components 19–29.
Ensure charts are responsive, accurate, accessible and visually consistent.
Phase 5 — Diagrams and planning
Implement components 30–37.
Include working interactive examples and appropriate data structures.
Phase 6 — Educational graphics and simulations
Implement components 38–46.
Prioritise correct mathematical and scientific behaviour.
Phase 7 — Interactive learning
Implement components 47–50.
Integrate with existing functionality without introducing competing data systems.
Phase 8 — AI rendering infrastructure
* Build the structured configuration schema.
* Build the component registry.
* Build validation.
* Build shared state.
* Build safe mathematical model handling.
* Integrate with Sparky behind an appropriate feature flag.
* Test interactive AI responses.
Phase 9 — Documentation and verification
* Complete the component playground.
* Complete documentation.
* Update AGENTS.md.
* Test all 50 components.
* Test combined experiences.
* Test accessibility.
* Test light and dark mode.
* Test mobile layouts.
* Test performance.
* Test security.
Phase 10 — Existing website adoption
Prepare a detailed plan for migrating existing pages to the shared component system.
Initially keep the new component library and playground isolated from the existing production interface.
Do not automatically redesign the entire existing website before I have reviewed and approved the component playground; continue safe development behind preview routes and feature flags while approval is pending.
Where integration is necessary to demonstrate compatibility, use isolated previews, development routes or feature flags.

## EDU-Y — IMPLEMENTATION STRATEGY

**Workstream sequencing note:** Use the following detailed checkpoints within the governing master phase sequence in §0.6. They are not independent instructions to restart the project or introduce a competing architecture.

101. Work in a safe sequence
This is a substantial platform expansion.
Do not attempt an uncontrolled all-at-once rewrite.
Use independently testable implementation stages.
Maintain a repository implementation checklist covering every requirement in this specification.
Record whether each requirement is:
* Already implemented.
* Extended.
* Newly implemented.
* Tested.
* Partially implemented.
* Blocked.
* Not yet implemented.
Do not mark functionality complete unless it actually works.
102. Stage 1 — Foundations
Begin with:
* Repository audit.
* Existing feature inventory.
* Shared data models.
* Curriculum versioning.
* Assessment result infrastructure.
* Shared service interfaces.
* Existing design system integration.
* Public routing investigation.
* Data protection improvements.
* Testing infrastructure.
Implement only the foundational changes that are genuinely needed.
103. Stage 2 — High-value public and integrated tools
Implement or improve:
* Personalised official examination timetable.
* Examination countdown.
* Grade boundaries calculator.
* Marks-needed calculator.
* Result predictor.
* CAO points integration.
* Exam time allocation calculator.
* Study timetable generator.
* Study catch-up planner.
* Focus timer.
* Analytics improvements.
* Feature feedback.
These capabilities should deliver useful functionality early while establishing shared integration patterns.
104. Stage 3 — Examination practice infrastructure
Implement:
* Examination question indexing.
* Topic classification.
* Question finder.
* Question viewer improvements.
* Marking scheme associations.
* Question attempts.
* Custom examination papers.
* Timed examination practice.
* AI marking.
* Mistake tracking.
Prioritise accurate and reliable subject coverage.
Do not claim comprehensive coverage until question indexing has been validated.
105. Stage 4 — Intelligent personalised learning
Implement:
* Syllabus mastery.
* Diagnostics.
* Study effectiveness insights.
* Examination readiness.
* Daily revision recommendations.
* Guided study sessions.
* Adaptive study planning.
* Mistake-based revision.
* Automatic result prediction updates.
Connect these to the existing flashcards, timetable, assessments and examination practice systems.
106. Stage 5 — Language learning
Implement:
* Oral practice.
* Adaptive oral simulation.
* Sraith Pictiúr.
* Listening comprehension.
* Listening vocabulary diagnostics.
* Verb conjugation.
* Translation and grammar integration.
Use appropriate AI cost controls.
107. Stage 6 — Coursework and future planning
Implement:
* Coursework manager.
* Milestones.
* Development logs.
* Official deadline calendar.
* Referencing.
* Essay planning.
* CAO eligibility.
* Subject choice.
* Course scenarios.
Connect these to the existing planner and assessment systems.
108. Stage 7 — Interactive educational tools
Implement:
* Shared graph plotter.
* Differentiation calculator.
* Integration calculator.
* Matrix calculator.
* Probability distributions.
* Chemical equation balancing.
* Circuit simulator.
* Ray diagrams.
* Virtual laboratories.
* Economics graphs.
* Biology diagrams.
* Applied Mathematics simulations.
* Accounting worksheets.
* Music intervals.
* Chord recognition.
* Melody and rhythm dictation.
* Cadence recognition.
* Set-work practice.
* Diagram assessment.
* Formula practice.
Implement shared engines before adding numerous interfaces around them.
109. Stage 8 — Final integration and refinement
Complete:
* AI assistant integration.
* Cross-feature workflows.
* Public visitor import.
* Public page SEO.
* Sitemap.
* Internal linking.
* Correct domain branding.
* Performance testing.
* Accessibility testing.
* Regression testing.
* Security review.
* Documentation.
Ensure the finished product feels cohesive.
110. Git and deployment approach
Inspect the current Git workflow.
Do not overwrite ongoing unrelated work.
Use an appropriate development branch or existing authorised branch.
Make logical, reviewable commits.
Avoid force-pushing.
Do not deploy incomplete work to production.
Use preview deployments or local testing where available.
Do not make unauthorised production database changes.
Preserve the ability to revert individual implementation stages.
If the available environment cannot perform a required deployment or migration, provide precise instructions and identify the remaining step.
Do not claim that deployment succeeded unless it has actually been verified.

## UI-K — FINAL DELIVERABLES

18. Deliver the following
* A complete StudyLC design system.
* A reusable library of 50 component families.
* A working developer component playground.
* A global design-token editor.
* A documented component registry.
* A versioned structured configuration schema.
* A secure interactive rendering engine.
* Shared state and component-binding infrastructure.
* A mathematical model registry.
* Initial working educational simulation templates.
* Sparky interactive response integration behind an appropriate feature flag.
* Developer documentation.
* Updated AGENTS.md instructions.
* Automated tests where practical.
* A website-wide adoption plan.
* A list of dependencies and their purposes.
* A record of known limitations.
* A clear implementation status for every component.
19. Git and deployment requirements
Work on an appropriate development branch rather than making uncontrolled changes directly to production.
Check for existing uncommitted changes before editing.
Do not overwrite unrelated work.
Make logical, reviewable commits.
Keep the repository in a functioning state at the end of each implementation phase.
Do not merge into production without my approval.
Do not perform destructive database changes.
If deployment requires manual configuration, clearly explain exactly what I need to do.
If new environment variables are necessary, document their names and purposes without exposing secret values.
20. Final report
At the end of the work, provide:
* A summary of what was implemented.
* The development branch name.
* The relevant commit hashes.
* The location of the component playground.
* A table showing the status of all 50 component families.
* The files created or modified.
* The dependencies added.
* The tests performed and their results.
* Any tests that could not be performed.
* Any unresolved bugs.
* Any security or performance limitations.
* Any manual deployment steps.
* The recommended next steps.
Be transparent about anything that is incomplete.
Do not substitute placeholder implementations for working functionality.
21. Overall development philosophy
The objective is to create infrastructure that will improve StudyLC for years, not merely to create 50 impressive-looking demonstrations.
Every new feature should be able to benefit from the same reusable components.
A slider should be built once and reused in hundreds of contexts.
A chart should be configurable rather than rewritten for each dataset.
A physics simulation should combine existing controls, graphics, calculations and numerical displays.
An AI-generated lesson should assemble approved components rather than inventing a completely different interface each time.
Changing the shared design system should update all components that use it.
New components should naturally fit into the existing infrastructure.
The final result should make StudyLC feel like one coherent, thoughtfully designed application.
For the UI workstream, use the completed audit and the verified React architecture and maintain its detailed implementation checklist. Then proceed through the implementation phases, completing and testing the actual functionality rather than stopping after producing a plan.
Prioritise correctness, reusability, visual quality, security, reliability and long-term maintainability.

## ARCH-21 — FINAL REPORT

**Reporting scope:** These workstream-specific reporting requirements supplement the master release gate; they do not represent the end of the entire programme unless every workstream is verified.

69. Report the completed work comprehensively
At the end of each significant implementation checkpoint, provide a report containing:
* Current migration phase.
* Changes completed.
* Relevant files.
* Git branch.
* Commit hashes.
* Tests performed.
* Test results.
* Known issues.
* Remaining tasks.
* Any manual steps required.
At the end of the complete migration, provide a comprehensive final report containing:
Architecture
* The final project structure.
* The chosen technology stack.
* Important architectural decisions.
* Dependency list and purposes.
* How feature modules communicate.
* How application state works.
* How persistence works.
* How routing works.
* How mobile functionality works.
Functional verification
* A complete feature parity checklist.
* Features successfully migrated.
* Features partially migrated, if any.
* Features that could not be verified.
* Existing bugs discovered.
* Migration-related bugs discovered and resolved.
* Any remaining legacy compatibility code.
Testing
* Unit test results.
* Integration test results.
* End-to-end test results.
* Type checking results.
* Linting results.
* Production build results.
* Visual verification results.
* Mobile verification results.
* Data compatibility results.
* Security review findings.
* Performance measurements.
Deployment
* Development branch.
* Relevant commit hashes.
* Preview deployment information where available.
* Vercel configuration.
* Environment variable requirements.
* Manual deployment steps.
* Service-worker transition information.
* Rollback instructions.
Outstanding work
* Known limitations.
* Remaining risks.
* Unverified functionality.
* Recommended next steps.
Be transparent.
Do not claim that tests passed if they were not run.
Do not claim that a feature works if it was not meaningfully verified.
Do not claim production readiness if important migration requirements remain incomplete.

FINAL INSTRUCTION
For the architecture workstream, begin by inspecting the actual repository and establishing the current state of both StudyLC and StudyJC and their mobile experiences.
Create the feature inventory, migration baseline, architecture plan and persistent progress tracker.
Then begin implementing the migration rather than stopping at the planning stage.
The intended final result is a modern, modular, maintainable React and TypeScript application built with Vite, retaining StudyLC's existing appearance, functionality, user data, backend integrations, public URLs and mobile experience.
This project must make future development substantially easier without sacrificing the functionality that already exists.
Prioritise:
1. Data preservation.
2. Functional parity.
3. Reliability.
4. Security.
5. Maintainability.
6. Type safety.
7. Testability.
8. Performance.
9. Visual consistency.
10. Future extensibility.
Do not rush the migration at the expense of these priorities.

## EDU-Z — FINAL PRODUCT REQUIREMENTS

**Reporting scope:** These workstream-specific reporting requirements supplement the master release gate; they do not represent the end of the entire programme unless every workstream is verified.

111. Final integration principles
Before completing the project, verify that:
* Subjects are configured once and recognised everywhere.
* Assessment results feed the relevant prediction services.
* Examination questions feed mastery evidence.
* Flashcards feed appropriate mastery evidence.
* Mistakes feed targeted revision.
* Curriculum outcomes inform question selection.
* Examination dates inform scheduling.
* Coursework milestones appear in tasks.
* Coursework estimates feed appropriate prediction scenarios.
* CAO planning uses the same grade and points engines.
* Public tools reuse integrated educational capabilities.
* Language practice connects with existing vocabulary systems.
* Simulations connect with relevant subjects.
* AI explanations use shared services.
* All meaningful user work is safely saved.
* Private information remains private.
* StudyLC and StudyJC display appropriate content.
* Existing features continue to work.
A student should not need to understand which underlying subsystem is responsible for a particular activity.
The platform should feel like one product.
112. Example of the intended student experience
A student joins StudyLC and selects their Leaving Certificate subjects.
The website automatically loads the appropriate subject specifications, assessment structures and verified examination dates.
The student records their Christmas examination results.
StudyLC identifies subjects and topics where more evidence is needed.
It provides appropriate diagnostic activities.
The student completes a Mathematics question, makes an algebraic error and receives feedback.
The mistake tracker records or suggests the relevant mistake.
The mastery system updates the appropriate topic evidence.
The next study session includes a targeted algebra activity.
The student practises a Spanish oral conversation.
Useful vocabulary is suggested for their existing wordbank.
The student adds a Physics project deadline.
Relevant project milestones appear in their planner.
They record a mock examination result.
The result predictor updates its estimate.
The CAO planner updates relevant points scenarios.
When the student asks the AI assistant what to study, the assistant uses this existing information rather than asking them to explain their entire academic situation again.
Everything should become progressively more useful as the student uses the platform.
At the same time, a visitor arriving from Google should be able to use a standalone differentiation calculator, grade predictor, exam timetable or oral practice resource without needing to understand the wider platform.
When that visitor creates an account, their useful work can become part of the integrated learning system.
113. Final reporting
At the end of each implementation stage, provide a clear report containing:
* Features completed.
* Existing features extended.
* Shared services introduced or improved.
* Integration points.
* Files changed.
* Database migrations.
* New public URLs.
* Tests performed.
* Test results.
* Known limitations.
* Remaining work.
* Required manual actions.
* Deployment status.
Maintain a durable implementation status document in the repository so work can continue across future Codex sessions.
If the task exceeds the available execution context, complete the current coherent stage, save the implementation status and clearly identify the next stage.
Do not silently abandon later requirements.
Do not pretend that all features are implemented when only the infrastructure exists.
114. Final instruction
For the educational expansion workstream, begin from the verified migration/design foundation and current audit of the actual repository.
Then proceed with implementation.
Your purpose is not to maximise the number of pages, files or individual tools.
Your purpose is to maximise the usefulness of the website to Irish secondary-school students while maintaining a coherent architecture, reliable data protection, accurate educational information, strong public discoverability and an excellent user experience.
Make informed engineering decisions without repeatedly asking me to approve ordinary implementation details.
Where a decision is genuinely consequential, irreversible or dependent on unavailable information, use a safe reversible approach or document the blocker.
Build upon the existing website.
Do not unnecessarily replace it.
Make StudyLC and StudyJC significantly more useful, intelligent, interconnected, reliable and discoverable.


# IX — FINAL MASTER ACCEPTANCE GATE AND CODEX HANDOVER

The project is complete only when the full applicable master requirement matrix is verified. Use the workstream acceptance criteria above together, not as alternatives.

Before requesting production approval, produce a consolidated release-readiness table containing:
- Every existing feature and interaction, with its source location, replacement and functional-parity evidence.
- Every new capability from EDU-14 through EDU-79 and all public route, analytics, data, security and integration requirements from the remaining EDU sections.
- Each of the 50 components, with actual implementation, playground demo, supported variants, accessibility and test evidence.
- Every simulation/model template and its mathematical or scientific reference cases.
- Every public route, its canonical URL per appropriate domain, meaningful HTML, authentication requirement, metadata, status and test result.
- StudyLC, StudyJC, each specialised mobile PWA and ordinary mobile-browser coverage, including applicable/not-applicable reasons.
- All data migrations, backwards compatibility, recovery scenarios, RLS/permissions, consent and privacy checks.
- Testing commands and actual outcomes, including unit, integration, browser E2E, production build, type checking, linting, accessibility, visual regression, offline/update, security and performance checks.
- Explicit external dependencies, content licensing gaps, official-source verification gaps, test-environment limitations, known bugs and blockers.
- The final branch/commits, preview links where verified, configuration requirements and exact deployment/rollback steps.

Use verified, partial, blocked and not-tested honestly. A feature with missing official data must not fabricate a result. A mobile PWA that has only been tested in an emulator must not be reported as verified on a real device. A preview is not a production deployment. No approval is implied by successful tests.

## Continuation instruction for subsequent Codex sessions

If this task spans sessions, continue from `docs/roadmap/progress.md` (or its documented equivalent), the requirements matrix, AGENTS.md and the current Git branch. Read the next pending master phase and relevant complete requirements. Verify prior commits and prerequisites, implement the next coherent task, test it, update the tracker, commit the verified work and state the exact next action. Do not restart the entire audit unless an actual change requires a focused re-audit. Do not silently abandon later phases.

## Final execution instruction

Start now. Inspect the actual repository and deployment structure, establish the baseline, create the durable work tracker, then implement the first dependency-ready changes. Do not merely produce a proposal, a list of tools, a set of screenshots, a mock-up or an empty directory tree.

Treat data preservation, correct educational content, functional parity, security, accessibility, reliability, maintainability, performance and a genuinely integrated student experience as essential. I want a new and improved StudyLC and StudyJC built on the existing product, including their mobile versions — not a different, smaller application or a collection of disconnected demonstrations.

Make ordinary implementation decisions independently, document significant choices, preserve my existing data and product decisions, and ask for approval only at genuine irreversible or consequential gates. Continue phase by phase until the full specification has been implemented and meaningfully verified, subject to the explicitly stated production-approval and external-data constraints.
