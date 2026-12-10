# Stage 1 candidate — user acceptance and release gates

This is a manual acceptance record for the existing native React/TypeScript foundation and migrated product. It is not a production deployment instruction or approval. Use disposable staging accounts and synthetic study records. Never enter real student data in a fixture, share a private token, reset browser storage as a workaround, or test a production migration against live records.

## Candidate and environment

- Candidate code: `46c0d51a2851e899caff1bcc8b082eb5fa5137d1`. Review [regression run 48652589368](https://github.com/h-mcv/Study_Website/actions/runs/48652589368) (all six jobs passed) and use only artifacts from that run. Do not mix brands or commits. [Guest preview archive](https://github.com/h-mcv/Study_Website/actions/runs/48652589368/artifacts/16459537572); [staging build archive](https://github.com/h-mcv/Study_Website/actions/runs/48652589368/artifacts/16459317566). GitHub authentication may be required. The [deployment guide](../deployment.md) explains how to serve the account-free preview artifacts locally; download study-react-previews from the run, extract, install the pinned repository lockfile at the matching checkout, and serve the desired extracted brand folder with `npm run preview -- --outDir /absolute/path/to/brand-folder`. Do not deploy the synthetic production candidate.
- For hosted account testing use an isolated Vercel preview, the staging Supabase project only, correct preview redirect allowlists and server-managed staging credentials. Record the deployment URL, source SHA and variant before testing. No production alias or production database should change.
- Previous Vercel preview attempts returned HTTP 402 free-plan quota (100 deployments/day). Wait for the provider limit to reset or an authorised plan change; do not retry repeatedly or circumvent it. Earlier deployed previews are not evidence for this candidate.
- Configure staging-only admin secrets and permitted provider credentials directly in the appropriate dashboard, not in this checklist. Spotify remains intentionally off pending provider permission, branding and real playback acceptance; do not enable it merely for testing.
- Record Pass / Fail / Blocked / N/A with reason, browser and OS version, device, route, brand, candidate SHA and observed outcome for every applicable journey. Record defects without including personal data, marks, account tokens or private screenshots. A failure involving persistence or authorisation blocks release.

## Manual acceptance

| ID | Surface | Test and expected outcome | Result |
| --- | --- | --- | --- |
| UAT-01 | LC, JC, hub; desktop and mobile browsers | Correct brand, welcome, navigation, direct clean public URLs, refresh, browser back/forward, redirects and legitimate old paths; no wrong-brand or private content; verify canonical metadata and noindex on staging. | Pending |
| UAT-02 | LC and JC web and mobile PWA | Sign up, sign in, allowed OAuth and recovery, sign out, switch disposable accounts. Unavailable data never initializes over existing data; guest cannot see private records; correct account/brand remains visible after navigation. | Pending |
| UAT-03 | Two sessions/devices | Save synthetic changes, refresh, sync across devices and create a deliberate stale-revision conflict. No lost/duplicate records; conflict and recovery are explicit. Test offline/reconnect and unsuccessful save without wiping existing local or cloud data. | Pending |
| UAT-04 | LC and JC web; applicable mobile study | Import/create/edit/reorder decks, sections and cards; test text, lists, timelines, diagrams/graphs, audio and music formats as applicable; preserve IDs and media; test draft recovery, review scheduling, mixed and continuous testing, progress, community import and explicit sharing. | Pending |
| UAT-05 | Both web brands | Planner, homework, timetable, calendar, supervised blocks, recurring events, subject create/edit, level/weekly target/category/colour/active status, school timetable and holidays. Names and links stay stable; logged work and historical assessments remain intact. | Pending |
| UAT-06 | LC and JC web | Record and edit results including decimal boundaries, reopen prior results and past-paper answers; assessment components, subject and cohort are not guessed; test LC 2027 Physics and LC 2028 revised subjects, delayed rollout and unknown/JC cases. Official links and first-revised-cohort weightings are accurate. | Pending |
| UAT-07 | Both web brands | Notebook, whiteboard, file import/export and past-paper viewer, marking scheme, annotations and reopening synthetic work. Review marking/educational limitations against actual source material. | Pending |
| UAT-08 | LC and JC web | Ordinary Sparky, Maths Helper, generation and marking tools: consent, successful response, provider error and rate limits. No AI-generated in-chat interactive components; website-authored interactions remain. | Pending |
| UAT-09 | LC and JC web | Chat membership, invites, multiple unread rooms, navigating without opening a room, real notification opt-in, permission denial, account switch; multiplayer and games, progress, study rewards and timer. No private message text in OS alerts. | Pending |
| UAT-10 | Staging admin only | Authorised admin login, directory/report, scoped edit, announcement types and action consent; deny ordinary account/anonymous privilege. Use disposable data only. | Pending |
| UAT-11 | Both installed PWAs; real iOS and Android | Install from correct origin, launch standalone, swipe, flip, test, audio/local speech, focus, resume, offline load and reconnect. Verify cross-device sync and safe worker update/handoff. On isolated preview only, test rollback with old cached worker and confirm retained data. | Pending |
| UAT-12 | Desktop/mobile; keyboard and assistive technology | Shared controls and component playground, focus order, dialogs, screen-reader labels, light/dark contrast, zoom, reduced motion, touch controls; inspect real-device load and responsiveness. | Pending |

## Sign-off boundary

The Stage 1 foundation code, automated regression evidence, hosted acceptance, physical-device acceptance and broader legacy parity are separate claims. Unknown curriculum cohorts and historical source mappings are intentionally not fabricated. Full semantic parity still requires reviewing outstanding differences in the [reconciliation ledger](stage-one-reconciliation-2026-12-10.md); narrower privacy-safe behavior and the owner-approved Sparky exclusion are documented there. No new Stage 2 feature work is implied by testing.

Before any approved production cutover: complete the [production preflight](production-preflight-2026-12-10.md), recheck current deployment targets, review the separately prepared compatibility/grant SQL against actual current catalog metadata, and obtain explicit owner approval for production schema changes, branch reconciliation and deployment. Record rollback targets. Do not run these SQL files against production as part of user testing. A successful UAT alone does not authorise a cutover.

Sign-off: Pending.
