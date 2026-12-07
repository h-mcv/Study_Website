# React integration checkpoint — proposed StudyLC 2.0 preview

This document narrows the next milestone now that Codex is available again. It supplements, but does not replace, the governing master specification, especially phases 03–07, 16–17. **A development preview is the goal; no production cutover is authorised.**

## 1. Establish the integration baseline
- Work in the current local Codex checkout. Inspect git status and preserve all interrupted structured flashcard/offline reconciliation edits. Complete or checkpoint that work without discarding changes.
- Read AGENTS.md, docs/roadmap/progress.md, requirements-matrix.md and master-spec.md. The local tracker is authoritative for completed migration work; the chat reports are not independent release evidence.
- Push the reviewed development branch to GitHub as a non-production branch. Do not push secrets, staging credentials, local backups or real student fixtures. Do not change production branch settings.
- Fetch origin/chatgpt/subject-models. The contribution branch is based on the older master roadmap branch, not the current React checkout. Review its diff and import ONLY contributions/react-ui and contributions/subject-models. Do not merge unrelated application files or reset the current branch.

## 2. Compile and reconcile
- Read both contribution READMEs and VISUAL-DIRECTION.md, MATH-NOTATION.md and PRACTICE-AND-PLANNING.md.
- Use the existing package manager and lockfile. Resolve dependencies for KaTeX and MathLive only if compatible, preferably reuse existing installed renderers. No competing UI kit, account store, planner, scheduler, graph parser or data-writing path.
- Run `sh contributions/react-ui/check-ui.sh` (standalone model compilation/assertions, strict UI type checking, TypeScript AST catalogue coverage). Fix actual problems instead of disabling checks. Adapt the workspace compiler invocation if necessary. This script has been added but not executed here.
- Run the actual application compiler, lint, full Node regression suite, local database tests and browser checks; do not rely on the isolated suite alone. Fix or explicitly gate the existing exam catalogue failure.
- Move accepted modules into the real feature directories with original model tests preserved. Track each accepted/rejected/merged contribution and the reason. Do not mark the 50 family requirements complete just because all 50 IDs exist.

## 3. Deliver one working preview
- Mount the design playground in a development-only gated route (proposed /design-system), with all 50 demos navigable. Use actual browser-rendered screenshots, not chat mock-ups. Check both brands, light/dark, approximately 390/768/1200px widths, controls, chart labels, keyboard, touch and reduced motion.
- Integrate approved primitives into the React shell and a small set of coherent existing feature slices. Prefer matrix calculator and graph plotter first; planner, tasks and flashcards only through existing validated data owners. No global restyle before visual approval.
- Keep not-yet-migrated functionality available through the existing verified legacy fallback and routing. Do not delete the HTML file or duplicate state ownership. Keep unfinished new features gated. The design playground is not a production feature.
- Verify staging auth, account isolation, stale revisions, lost save responses, offline reconciliation, cross-device resume, structured card compatibility, draft recovery and safe sign-out. Do not apply production migrations or use real student accounts.
- Build and serve StudyLC, StudyJC and the existing hub/mobile surfaces as applicable. Preserve public route URLs, metadata, sitemaps, verification tokens, guest access, redirects and service-worker behavior. Test real build artifacts and installed PWA upgrades.

## 4. Release decision
Proposed preview scope: existing React shell, migrated calculators, planner and tasks where verified, migrated flashcards only where verified, shared component primitives, and a gated design-system playground. New simulations or tools may join when their full vertical slice passes. Everything else stays in the existing application or gated.

Before a public production update, record:
- exact commit, route/brand matrix, migrated vs retained legacy features;
- test commands and results, including the actual working-tree suite;
- browser captures and user design approval;
- verified persistence, old/new data compatibility, mobile/offline/PWA and public-route checks;
- deployment preview URL, rollback reference and instructions, any production migration approval requirements;
- known failures, excluded scope and whether each issue blocks release.

The governing master plan requires the Phase 04 parity gate before full replacement. A partial preview is not a claim of complete migration. Do not replace the live site with a reduced feature set. Seek explicit approval before switching production, updating production databases or public cutover.

## 5. Continue efficiently
Complete this vertical integration checkpoint before expanding the isolated contribution library further. Reuse tested modules and existing architecture, batch related changes, keep the tracker current, and stop only at a substantial milestone or genuine blocker. Once the actual React branch is available through GitHub, parallel contributions can target the current contracts instead of speculative adapters.
