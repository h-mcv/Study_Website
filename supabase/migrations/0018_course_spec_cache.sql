-- Shared, versioned cache for parsed Leaving Certificate course specifications.
-- Full PDFs stay in the public SEC mirror; only structured outcome data is cached here.
create table if not exists public.course_spec_cache (
  spec_id text primary key,
  subject_name text not null,
  source_path text not null,
  source_sha text not null,
  parser_version integer not null default 1,
  page_count integer not null default 0,
  analysed_pages integer not null default 0,
  outcomes jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint course_spec_cache_spec_id_length check (char_length(spec_id) between 2 and 100),
  constraint course_spec_cache_outcomes_array check (jsonb_typeof(outcomes) = 'array')
);

alter table public.course_spec_cache enable row level security;
-- Access is intentionally routed through the authenticated course-spec-cache Edge Function.
-- Its service-role client performs read/write operations; browser clients cannot inspect or overwrite the shared cache.
revoke all on table public.course_spec_cache from anon, authenticated;
grant all on table public.course_spec_cache to service_role;

create index if not exists course_spec_cache_source_sha_idx
  on public.course_spec_cache (source_sha);

comment on table public.course_spec_cache is
  'Shared parsed Leaving Certificate curriculum outcomes, cached by specification ID and SEC source SHA. Official wording and AI-generated sub-objectives are stored separately.';