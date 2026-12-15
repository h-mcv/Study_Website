-- Install after reviewing in a disposable Supabase project. No client access.
create table if not exists public.google_connection_requests (
 state_hash text primary key,
 owner_id uuid not null references auth.users(id) on delete cascade,
 verifier text not null,
 expires_at timestamptz not null
);
alter table public.google_connection_requests enable row level security;
revoke all on public.google_connection_requests from public, anon, authenticated;
grant select,insert,update,delete on public.google_connection_requests to service_role;
create index if not exists google_connection_requests_expiry on public.google_connection_requests(expires_at);

create table if not exists public.google_connections (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 account_key text not null,
 generation uuid not null default gen_random_uuid(),
 refresh_cipher text not null,
 scopes text[] not null default '{}',
 snapshot jsonb not null default '{}',
 status text not null default 'connected' check(status in ('connected','reconnect','error')),
 updated_at timestamptz not null default now(),
 next_sync_at timestamptz not null default now(),
 lease_until timestamptz not null default '-infinity',
 unique(owner_id,account_key)
);
alter table public.google_connections enable row level security;
revoke all on public.google_connections from public, anon, authenticated;
grant select,insert,update,delete on public.google_connections to service_role;
create index if not exists google_connections_due on public.google_connections(next_sync_at) where status <> 'reconnect';
create index if not exists google_connections_owner on public.google_connections(owner_id);
-- No RLS policies are deliberately provided: only the authenticated Edge Function
-- (using its server credential) may read or mutate these records.
