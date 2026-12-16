-- Immutable, private generated PDF pairs; never put PDF bytes in study_state.
create table if not exists public.generated_exam_papers (
  user_id uuid not null references auth.users(id) on delete cascade,
  paper_id text not null check (paper_id ~ '^(lc|jc)/[a-z0-9-]+/[0-9]{4}/ai-[a-f0-9-]{36}/paper\.pdf$'),
  cycle text not null check (cycle in ('lc','jc')),
  created_at timestamptz not null default now(),
  metadata jsonb not null check (jsonb_typeof(metadata) = 'object' and octet_length(metadata::text) <= 8192),
  paper_base64 text not null check (length(paper_base64) between 32 and 12000000 and left(paper_base64,7) = 'JVBERi0'),
  scheme_base64 text not null check (length(scheme_base64) between 32 and 12000000 and left(scheme_base64,7) = 'JVBERi0'),
  primary key(user_id,paper_id),
  check (paper_id like cycle || '/%')
);
create index if not exists generated_exam_papers_owner_cycle_created
  on public.generated_exam_papers(user_id,cycle,created_at desc);
alter table public.generated_exam_papers enable row level security;
revoke all on public.generated_exam_papers from public, anon, authenticated;
grant select,insert on public.generated_exam_papers to authenticated;
create policy generated_exam_papers_read_own on public.generated_exam_papers
  for select to authenticated using ((select auth.uid()) = user_id);
create policy generated_exam_papers_insert_own on public.generated_exam_papers
  for insert to authenticated with check ((select auth.uid()) = user_id);
