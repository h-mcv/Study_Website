# Stage I acceptance checkpoint — 10 December 2026

This is a current acceptance ledger, not a declaration of full parity. The [legacy inventory](feature-inventory.md) is the original baseline. The [detailed reconciliation log](stage-one-reconciliation-2026-12-10.md) records implementation changes, and the [production preflight](production-preflight-2026-12-10.md) records deployment and schema differences. The [master specification](../roadmap/master-spec.md) and [requirements matrix](../roadmap/requirements-matrix.md) remain authoritative.

**Verified integrated code:** eece218b838abcaef0b92872018fb6d65563b8ef. Full workflow [48634890292](https://github.com/h-mcv/Study_Website/actions/runs/48634890292): six successful jobs. Prior walkthrough/reminder [48634123806](https://github.com/h-mcv/Study_Website/actions/runs/48634123806) and flashcard/mobile [48631804981](https://github.com/h-mcv/Study_Website/actions/runs/48631804981) also passed. Assessment-draft guard candidate 4cecd7b22f0f195d7ee2f84a153d3d869ade8592: [48635753163](https://github.com/h-mcv/Study_Website/actions/runs/48635753163), five jobs passed, final React/design job pending when this ledger was drafted. Check exact run conclusion before integration.

Evidence is synthetic/browser/isolated SQL unless explicitly stated otherwise. Successful build, strict TypeScript and native dependency graph do not establish all legacy interactions or live authorization.

| Inventory | Implemented migration coverage | Acceptance status | Remaining verification / difference |
| --- | --- | --- | --- |
| LEG-01 Landing/navigation | LC, JC, hub, public and guest routes, React shell | PARTIALLY_VERIFIED | Hosted aliases, direct-entry routes, visual and performance comparison. |
| LEG-02 Account | Typed identity, guest, profile, onboarding/recovery and account guards | PARTIALLY_VERIFIED | Actual hosted sign-in, callback, reset and recovery with disposable accounts. |
| LEG-03 Sync/recovery | Owner-scoped CAS, revisions, offline and backup/recovery | PARTIALLY_VERIFIED | Real simultaneous sessions, cross-device offline reconnect and rollback. |
| LEG-04 Flashcard library/editor | Native deck, section and draft workflows, legacy import reconciliation | PARTIALLY_VERIFIED | Compare remaining original editor/import actions and round-trip all formats. |
| LEG-05 Cards/media | Structured, graph, diagram, music and media flows | PARTIALLY_VERIFIED | Real audio storage, playback, recording/cropping and physical touch. |
| LEG-06 Review | Native review, saved practice, focus and local-only term speech | PARTIALLY_VERIFIED | Exact legacy scheduling and listening/gravity/other mode parity; live AI and physical voice support. |
| LEG-07 Draft/community | Owner-fenced recovery, sharing, reporting and moderation | PARTIALLY_VERIFIED | Real staging policy, report and shared-deck flows; production report INSERT grant. |
| LEG-08 Planner | Native timetable, tasks, scheduling and calendar; candidate assessment handoff/draft protection | PARTIALLY_VERIFIED | Exact planner heuristics, assessment guard final CI, live account saves and integrated device scheduling. |
| LEG-09 Assessments/Insights | Native results, coursework, readiness, CAO calendar (verified 2027), study reminders | PARTIALLY_VERIFIED | Remaining legacy chart/action comparisons, actual notification delivery and live saved records. Update deadline catalogue for later cycles. |
| LEG-10 Past papers | Native catalogue, viewer, answer editing/marking and coordinate preview | PARTIALLY_VERIFIED | Exact PDF overlay/detection behavior; production answer table, storage and live marking. |
| LEG-11 Curriculum | Native cache/coverage workflows, explicit reviewed import | PARTIALLY_VERIFIED | Live curriculum/provider verification, source and outcome coverage. |
| LEG-12 AI | Ordinary Sparky, Maths Helper and reviewed study commands | PARTIALLY_VERIFIED | Real provider/authorization, streaming and image/PDF context behavior. AI-generated in-chat interactive renderer explicitly NOT_APPLICABLE_WITH_REASON (owner scope decision). |
| LEG-13 Wordbanks | Native wordbank editing/review and language tools | PARTIALLY_VERIFIED | Compare OCR/import/export, ordering, voice and translation provider. |
| LEG-14 Public tools | Native tools, reference routes and branded static builds | PARTIALLY_VERIFIED | Hosted rewrite/SEO/alias checks; route-level accessibility/visual/performance acceptance. |
| LEG-15 Social/admin | Rooms, reports, action announcements, account administration, optional metadata alerts, limited activity counters | PARTIALLY_VERIFIED | Live staging authorization/admin configuration. Alerts opt-in when preference absent; generic desktop notices, no push/deep-link. Analytics intentionally limited to fixed events, not legacy click-everything. |
| LEG-16 Games/appearance | Native games, OpenKrillion, saved appearance, closet and 20-chapter walkthrough | PARTIALLY_VERIFIED | Real multiplayer authorization, physical touch, remaining game/mascot behavior. Walkthrough uses simplified isolated examples, not legacy automated live-component manipulation. |
| LEG-17 Watch/Spotify | Migration/integration work tracked separately | BLOCKED | Physical Garmin verification and approved Spotify provider credentials/branding; no unsupported claim of release readiness. |
| LEG-18 Mobile PWA | LC/JC React flashcard shells, worker handoff and rollback browser fixtures | PARTIALLY_VERIFIED | Install/update/rollback/offline on actual iOS and Android. Prior intermittent worker activation failure retained in reconciliation log. |
| LEG-19 Study Prep | Native evidence, assessment/reference and practice workflows | PARTIALLY_VERIFIED | Live provider, source/capability comparison, and remaining marking/coverage acceptance. |

## Phase exits

- Phase 00: baseline/inventory established; final route-by-route acceptance evidence remains outstanding.
- Phase 01: reproducible isolated React/TS foundation, builds, lint and synthetic regression verified. Hosted preview availability is an external gate.
- Phase 02: safety models and intercepted account behavior verified; real hosted account/provider isolation and recovery remain open.
- Phase 03: broad native implementation across all inventoried families; remaining behavioral comparisons and external integration gaps mean complete parity is not signed off.
- Phase 04: synthetic public routes, mobile worker upgrade and packaging tests; actual devices, deployed routing, performance and approved rollback still open.

## Release gate (not authorised in this checkpoint)

1. Complete remaining native legacy action/format comparisons and evidence against the fine-grained requirements matrix. Record owner-approved intentional differences explicitly.
2. Run full workflow for the exact integrated candidate; resolve all failures and document any reproducible flakiness.
3. Deploy disposable staging preview when Vercel quota permits, configure staging-only admin/provider access securely and test two isolated accounts, CAS, recovery, RLS, uploads and provider calls. No real student rows or production writes for testing.
4. Verify physical iOS/Android installed PWA offline, update and rollback; Garmin device if available. Check accessibility and performance against original baseline.
5. Reconcile main with candidate without dropping concurrent changes; recheck current deployment aliases and production schema (including missing exam answers, community reports INSERT, chat/game/admin RPCs). Prepare reversible compatibility migrations, confirm rollback targets and obtain explicit owner approval.
6. Only after approval and verified gates, deploy and monitor cutover. Retain the original release and backups; Stage I is not complete just because all current CI jobs pass.

No main update, live student-data modification, production deployment or production schema mutation in this checkpoint.
