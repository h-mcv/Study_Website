-- Production-only alternative to create-only 0030_community_reports.sql.
-- Run only during an approved release after rechecking the production catalog.
-- Preserve the existing bigint identity, rows, foreign keys, and service grants.
begin;
lock table public.community_reports in share row exclusive mode;
do $guard$
begin
 if (select count(*) from information_schema.columns where table_schema='public' and table_name='community_reports') <> 4
    or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='community_reports' and column_name='id' and data_type='bigint' and identity_generation='ALWAYS')
    or (select count(*) from pg_policies where schemaname='public' and tablename='community_reports') <> 1
    or not exists(select 1 from pg_policies where schemaname='public' and tablename='community_reports' and policyname='community_reports_insert' and cmd='INSERT' and roles=array['authenticated']::name[])
    or not exists(select 1 from pg_constraint where conrelid='public.community_reports'::regclass and contype='u' and pg_get_constraintdef(oid)='UNIQUE (reporter_id, deck_row_id)')
    or pg_get_serial_sequence('public.community_reports','id') is distinct from 'public.community_reports_id_seq'
 then raise exception 'Production report schema changed; stop and review.'; end if;
end
$guard$;
alter table public.community_reports enable row level security;
revoke all on table public.community_reports from public, anon, authenticated;
revoke all (id, reporter_id, deck_row_id, created_at) on table public.community_reports from public, anon, authenticated;
revoke all on sequence public.community_reports_id_seq from public, anon, authenticated;
grant insert (reporter_id, deck_row_id) on table public.community_reports to authenticated;
alter policy community_reports_insert on public.community_reports to authenticated
 with check (reporter_id=(select auth.uid()) and exists (
  select 1 from public.community_decks deck
  where deck.id=community_reports.deck_row_id and deck.owner_id<>(select auth.uid())
 ));
-- Identity assignment happens implicitly; direct sequence use and report reads are denied.
commit;
