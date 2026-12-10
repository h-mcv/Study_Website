-- Staging compatibility with production's existing action announcement shape.
-- Preserve rows, identity, RLS and server-only mutation grants.
alter table public.announcements add column if not exists payload jsonb;
alter table public.announcements drop constraint if exists announcements_kind_check;
alter table public.announcements add constraint announcements_kind_check check (kind in ('banner','popup','action'));
-- Production already has this shape; independently review its catalog before release.
