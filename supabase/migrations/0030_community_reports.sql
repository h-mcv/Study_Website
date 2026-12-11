-- Restore the legacy insert-only Community report contract on empty staging.
-- Deliberately fail if the table already exists: reconcile an existing production
-- schema and policies before release, rather than replacing report data.
create table public.community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  deck_row_id uuid not null references public.community_decks(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (reporter_id, deck_row_id)
);
create index community_reports_deck_idx on public.community_reports(deck_row_id);
alter table public.community_reports enable row level security;
revoke all on public.community_reports from public, anon, authenticated;
grant insert (reporter_id, deck_row_id) on public.community_reports to authenticated;
grant all on public.community_reports to service_role;
create policy "report a foreign published deck" on public.community_reports
  for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and exists (
      select 1 from public.community_decks deck
      where deck.id = community_reports.deck_row_id
        and deck.owner_id <> (select auth.uid())
    )
  );
