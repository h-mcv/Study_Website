-- Release-only alternative to the existing 0014_exam_paper_answers.sql.
-- Run only if production catalog confirms the table is absent, after approval.
-- Do not run both historical 0014 files as a single migration version.
begin;
create table public.exam_paper_answers (
 user_id uuid not null references auth.users(id) on delete cascade,
 exam_file text not null,
 answers jsonb not null,
 updated_at timestamptz not null default now(),
 primary key (user_id, exam_file)
);
alter table public.exam_paper_answers enable row level security;
revoke all on table public.exam_paper_answers from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.exam_paper_answers to authenticated, service_role;
create policy "select own exam answers" on public.exam_paper_answers for select to authenticated
 using ((select auth.uid()) = user_id);
create policy "insert own exam answers" on public.exam_paper_answers for insert to authenticated
 with check ((select auth.uid()) = user_id);
create policy "update own exam answers" on public.exam_paper_answers for update to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own exam answers" on public.exam_paper_answers for delete to authenticated
 using ((select auth.uid()) = user_id);
commit;
