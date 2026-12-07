-- Published deck copies used by the desktop and mobile Community views.
create table public.community_decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  deck_id text not null check (length(btrim(deck_id)) > 0),
  owner_name text not null check (length(owner_name) between 1 and 40),
  subject_name text not null,
  topic text not null check (length(topic) between 1 and 120),
  card_count integer not null check (card_count > 0),
  snapshot jsonb not null,
  copies integer not null default 0 check (copies >= 0),
  updated_at timestamptz not null default now(),
  unique (owner_id, deck_id),
  check (case when jsonb_typeof(snapshot -> 'cards') = 'array'
    then jsonb_array_length(snapshot -> 'cards') = card_count else false end)
);

create index community_decks_owner_recovery_idx on public.community_decks (owner_id, id desc);
create index community_decks_recent_idx on public.community_decks (updated_at desc);
create index community_decks_popular_idx on public.community_decks (copies desc, updated_at desc);

alter table public.community_decks enable row level security;
revoke all on public.community_decks from public, anon, authenticated;
grant select, delete on public.community_decks to authenticated;
grant insert (owner_id, deck_id, owner_name, subject_name, topic, card_count, snapshot, updated_at),
      update (owner_id, deck_id, owner_name, subject_name, topic, card_count, snapshot, updated_at)
  on public.community_decks to authenticated;

create policy "read published decks" on public.community_decks
  for select to authenticated using (true);
create policy "publish own deck" on public.community_decks
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "update own published deck" on public.community_decks
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "unpublish own deck" on public.community_decks
  for delete to authenticated using (owner_id = (select auth.uid()));

create function public.increment_community_copies(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.community_decks
    set copies = copies + 1
    where id = p_id and owner_id <> (select auth.uid()) and copies < 2147483647;
$$;
revoke all on function public.increment_community_copies(uuid) from public, anon, authenticated;
grant execute on function public.increment_community_copies(uuid) to authenticated;
