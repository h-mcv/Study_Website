# Stage I — main-branch reconciliation checkpoint, 10 December 2026

Integration source: `ac5fe61c2b492944aaf6e93f179d0aa1e693b638`. Main unchanged at `d7be576941ac9cb699e3157e9796092b3c9af604`. Common ancestor `9db414321b4c533bd5c8b125fbc2e5853750d11e`. No production writes or cutover authorised.

## Evidence and decisions

- At scope amendment c1cbe2b, recursive three-way blob audit returned 21 changed files identical, 38 main-only paths, 50 differently changed on both branches, 342 integration-only paths. A path count is not a feature count. Do not fast-forward or overwrite either tree.
- The previous 8fc8a29 checkpoint passed all six jobs (48594294838), including all three strict native-script gates. Current ac5fe61 typecheck, lint, all-brand native-script gate and subject/design catalogue checks passed (48600172778); remaining full browser regression was running at inspection.
- 3b8707f full regression run 48599211372 passed all six jobs. A duplicate run was still running when inspected. 7f9c516 Node and legacy builds passed; final account/brand-fencing changes at ac5fe61 are included in the latest running checks.
- User scope decision: remove Sparky-generated in-chat interactive components, structured streaming and component-selection prompts, not existing chat, other AI study tools or website-authored interactions. See master-spec and EDU-S.77 N/A with reason. No runtime deletion needed because this renderer had not been integrated into ordinary Sparky.

| Main-only or divergent area | Native integration counterpart and decision | Evidence / remaining verification |
| --- | --- | --- |
| Daily OpenKrillion, old standalone HTML | Native game, typed bank/engine/scene; restored automatic daily resume, preview namespaces and own-brand share URL at bf6c255. Canonical sites use original keys. Earlier unscoped preview data stays untouched; no silent cross-brand copy. | Node/React/browser passed at bf6c255; one independent mobile rollback failed. |
| CourseSpecPanel, model, import, service | CourseSpecView, course-spec-analysis/importer/reader, course-progress, mapping/guidance; restored explicit owner-bound review before save at 3b8707f, preserving strict exact quote validation and no partial batch saves. The main importer tolerated unsupported quotes; deliberately retain the safer all-batch validation rather than presenting incomplete results as verified. | 48599211372 all six passed; real provider and cache service still require hosted acceptance. |
| Earlier editor-drafts and paste-cards modules | Current brand/owner/stamp-bound editor store plus explicit earlier-form review/copy/export, original bytes retained, stale revision export only; old supported separators restored. | 7f9c516 Node passed, ac5fe61 full regression pending. |
| Main-only AI-card import | GeneratedCards and generated-cards use original notes/photo workflows, add PDF, format selection, review, export and guarded private deck append. | Detailed old workflow comparison and live AI verification remain open; do not cherry-pick the obsolete implementation wholesale. |
| Main-only reference HTML/JS | Native typed ReferencePage and reference content, release SEO packaging and original public routes; no legacy application JS in new bundle. | Three-brand build and browser smoke; canonical production deployment not performed. |
| Main-only exam evidence and revision plan | Native ExamPrepHistory and prep-model, saved plans, mistake evidence and original records; existing official calendar recovered separately. | Native tests; reconcile remaining exact legacy behavior and new/old result shapes. |
| Earlier LegacyCacheReviewPanel and backup flows | Current LocalCopyReviewPanel/ForeignCachePanel and guarded owner-scoped backup/deck recovery. | Compare any main-only tests and cross-version account paths; no automatic recovery of ambiguous records. |
| Main-only tests and remaining shared-path divergence | Port relevant behavioral assertions to the authoritative native model; do not merge obsolete duplicate React components or reintroduce legacy JS. | Still open. |
| Mobile upgrade and rollback | Both brand browser fixtures test same-URL worker transition, offline, callback bypass, restored legacy shell and unchanged device data. One earlier Chromium rollback failure observed waiting legacy worker with active candidate. 132dc28 avoids repeated active-worker message probes during handoff; passive registration checks still require real worker identity and no forced activation. | Subsequent two 3b8707f runs' worker jobs passed, 132dc28 worker job passed. Latest full browser suite pending. Physical installed iOS/Android tests remain required. |

## Remaining Stage I acceptance gates

1. Complete semantic reconciliation of remaining main-only/divergent paths and test assertions. Preserve safe native replacements; record any deliberate difference.
2. Run full latest regressions and investigate non-deterministic browser/service worker failures, including rollback on real installed mobile devices. No artificial skipWaiting or cache deletion to obtain green tests.
3. Verify hosted LC/JC accounts, genuine AI/provider and private storage operations using authorised disposable accounts, plus existing-data recovery and concurrent revisions. Spotify remains disabled pending provider approval and brand asset.
4. Reconcile production SQL/grants, new RPCs, existing functions, original deployment configuration and actual rollback targets. Use only disposable staging tests; do not change production without approval.
5. Produce complete feature/route/surface acceptance matrix, accessibility, performance and release packaging evidence; seek explicit cutover approval. The native application module graph being 100% TypeScript is not a claim that Stage I is formally closed.
