# Production cutover preflight — 10 December 2026

**Read-only inspection; no production writes, migration, branch changes or deployment.**

## Repository and deployment
- Main d7be576941ac9cb699e3157e9796092b3c9af604 and integration ebf3e68e32e22287830e174969b9118dc7d0c396 diverged from 9db414321b4c533bd5c8b125fbc2e5853750d11e. At inspection: 457 migration-only and 54 main-only commits, 109 paths changed on main since common ancestor. Official calendar recovered; more reconciliation required before a merge. Do not force-push or take either tree wholesale.
- Vercel production history for studylc, studyjc, study-website all shows main. Root migration Vercel config remains staging-only. Preview-only hub SITE_VARIANT=hub was missing; scoped preview variable added. No production config changes.
- Recent successful production deployment IDs returned by Vercel: LC dpl_A3X2zzLTb4jSdHRQmZ9hN2SjEAmu; JC dpl_EHQVAKD3DAFThAQnMbyZNHTMWR1W; hub dpl_28LWHcBM1wAyzrAjrp8oGVPiZPTx. These are historical successful records, not independently verified current alias targets. Record actual aliases and approved rollback targets again immediately before release.
- Production packaging is separate and gated; synthetic tests only. Never deploy a synthetic package. Vercel root config and routing must be switched explicitly after acceptance.

## Database contracts
Catalog metadata only, compared isolated staging against production. Both projects healthy; private chat-images and music-audio buckets have matching MIME and size limits. No personal records queried.

| Contract | Observation | Release action |
| --- | --- | --- |
| study_state, history, save_study_state and common RPC signatures | Existing tables and matching catalog signatures | Verify real authenticated reads/writes, revision conflicts and storage policies; signatures alone are not parity |
| exam_paper_answers | Missing in production; staging exists | Review/apply existing 0014 with explicit grants and owner RLS in approved release; verify local device answer recovery and two-account isolation |
| exam_questions, exam_question_attempts | Missing in production | Review whether the unused indexing/pattern contracts are required; do not blindly deploy dormant tables |
| community_reports | Exists, bigint GENERATED ALWAYS identity, same reporter/deck pair uniqueness and foreign keys, no authenticated INSERT grant | Preserve existing data/identity; reconcile grant and restrictive policy, not create-only 0030 |
| study_find_chat_user | Missing | Review/apply 0027 and verify exact lookup without exposing directory details |
| study_move_ultimate and supporting functions | Missing | Review/apply 0028 only after checking legacy-client compatibility |
| study_game_leaderboard, study_publish_game_score and helpers | Missing | Review/apply adapted 0029. Production already has game_scores_keep_best BEFORE UPDATE; lower historical score publication and legacy upsert-before-save may conflict with stricter guard. Do not blindly apply trigger before reconciling |
| Privileges | Existing production anon/auth roles have TRUNCATE, REFERENCES, TRIGGER grants on selected game/report tables; report INSERT absent | Explicitly review/revoke excessive grants; RLS is not a TRUNCATE protection |
| Production-only tables | user_wallet, user_unlocks, coin_earn_log, ai_usage_daily, closet_catalog, exam_topic_index, exam_topic_scan_log | Retain and reconcile rewards/indexing contracts; never replace production schema with staging |

## Gate order
1. Reconcile all main-only changes and retest merged source.
2. Finish feature parity; no same-origin links back to a removed legacy application.
3. Review additive production migration plan against actual catalog and existing legacy clients; verify a disposable staging copy and authorization tests. Obtain explicit production migration approval.
4. Verify hosted LC/JC accounts, AI, storage, notifications, recovery and installed mobile on physical devices.
5. Verify production package public/private route metadata, sitemap, robots, Google verification, callbacks, manifests, aliases, and actual rollback path. Capture current deployment IDs, migration plan, backups and checks.
6. Only with explicit cutover approval, merge reviewed source into main, select real React production build for each project, and verify new live sites. Do not remove the legacy source/history until rollback is proven.

## Production Community reports compatibility candidate

- 10 December read-only catalog recheck: existing table has exactly id bigint GENERATED ALWAYS identity, reporter_id UUID, deck_row_id UUID, created_at timestamptz, the original primary/unique/foreign keys, RLS enabled, one authenticated INSERT policy named community_reports_insert, and public.community_reports_id_seq. Authenticated and anon have TRUNCATE/REFERENCES/TRIGGER grants but no INSERT. Signed-in Community deck read policies permit the foreign deck lookup.
- Reviewed candidate: [sql/production-community-reports.sql](sql/production-community-reports.sql). This is an explicit release-only alternative to staging 0030, not an automatic migration. It does not create, drop or replace report rows or alter IDs; it revokes excess browser-role table, column and sequence privileges, grants only reporter/deck insert, and strengthens the existing owner check. Preserve service-role and owner grants. Stop on schema drift, re-review constraints, effective privileges and downstream moderation before applying; coordinate production migration history instead of running create-only 0030 against an existing table.
- Verified in the isolated staging database using a transaction-scoped separate schema mirroring the production bigint identity, original INSERT policy, original row and broad grants; used the same SQL with fixture-schema substitution and transaction wrappers. Real SQL-role checks: valid foreign report with generated bigint ID succeeds without direct sequence USAGE; existing original report remains; duplicate, self, forged, anonymous, SELECT, UPDATE, DELETE and excess TRUNCATE/TRIGGER/sequence privileges denied. First fixture attempt failed the existing community_decks card-count/snapshot check, then corrected to a one-card snapshot and passed. Rolled back; fixture schema absent and zero residual auth fixture users. This is SQL-role testing, not a hosted PostgREST end-to-end report. No production writes, permission changes or deployment.
- Supabase documentation reviewed: https://supabase.com/docs/guides/database/postgres/column-level-security and https://supabase.com/docs/guides/database/postgres/row-level-security. Changelog markdown endpoint unavailable through web fetch; no new Supabase API or version-specific dependency was introduced.

## Production exam-answer compatibility candidate

- Fresh production catalog query on 10 December confirmed public.exam_paper_answers is absent; no student rows or other content queried. Existing historical migration 0014_exam_paper_answers.sql shares its version prefix with 0014_chat_direct_messages.sql. Do not blindly replay or renumber previously applied migrations.
- Reviewed release-only candidate: [sql/production-exam-paper-answers.sql](sql/production-exam-paper-answers.sql). It preserves the original owner/file composite key, JSON payload and timestamp; creates only the absent table; restricts access to owner-only authenticated CRUD with explicit SELECT/UPDATE policies and WITH CHECK, retains server CRUD and removes excessive default grants. It is not an automatic migration. Recheck actual catalog and migration history immediately before approved production DDL.
- Real isolated staging SQL test with a separate transaction-scoped schema (same SQL except schema substitution and transaction wrappers), two synthetic auth users: owner create/update/delete, exact-timestamp current revision update and stale revision rejection, original client upsert compatibility, foreign select/update/delete and forged owner insertion denied, owner reassignment denied, anonymous read/write and excessive TRUNCATE/TRIGGER/REFERENCES privileges denied. Original record verified intact. Rolled back; fixture schema absent and zero residual test users. This is not a live PostgREST or production test. Original legacy clients can still upsert their own rows without CAS, so cross-version concurrency requires cutover/recovery guidance; do not claim server-enforced CAS for arbitrary old clients.
- Documentation reviewed: https://supabase.com/docs/guides/api/securing-your-api and https://supabase.com/docs/guides/database/postgres/row-level-security. Changelog markdown endpoint returned an access error. No new Supabase API or dependency introduced.
