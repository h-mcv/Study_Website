-- Account-scoped cache for parsed Leaving Certificate course specifications.
-- Full PDFs remain in the public SEC mirror; only structured outcome data is cached here.
-- Scoping each cache entry to its owner prevents one signed-in user from poisoning
-- another student's curriculum data.
create table if not exists public.course_spec_cache (
  user_id uuid not null references auth.users(id) on delete cascade,
  spec_id text not null,
  subject_name text not null,
  source_path text not null,
  source_sha text not null,
  parser_version integer not null default 1,
  page_count integer not null default 0,
  analysed_pages integer not null default 0,
  outcomes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, spec_id),
  constraint course_spec_cache_spec_id_length check (char_length(spec_id) between 2 and 100),
  constraint course_spec_cache_outcomes_array check (jsonb_typeof(outcomes) = 'array')
);

alter table public.course_spec_cache enable row level security;
-- All access is routed through the authenticated course-spec-cache Edge Function.
-- The service-role client additionally scopes every query to auth.uid().
revoke all on table public.course_spec_cache from anon, authenticated;
grant all on table public.course_spec_cache to service_role;

create index if not exists course_spec_cache_source_sha_idx
  on public.course_spec_cache (user_id, source_sha);

comment on table public.course_spec_cache is
  'Account-scoped parsed Leaving Certificate curriculum outcomes, keyed by user, specification ID and SEC source SHA. Official wording and AI-generated sub-objectives are stored separately.';