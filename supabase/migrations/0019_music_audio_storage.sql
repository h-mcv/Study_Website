-- Private storage for user-owned music recordings used by listening-extract flashcards.
-- Object paths are "<auth user id>/<generated filename>.mp3"; the first folder
-- makes each object owner-readable and owner-writable only.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'music-audio',
  'music-audio',
  false,
  26214400,
  array['audio/mpeg']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 26214400,
  allowed_mime_types = array['audio/mpeg'];

drop policy if exists "read my music flashcard audio" on storage.objects;
create policy "read my music flashcard audio"
  on storage.objects for select
  using (
    bucket_id = 'music-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "upload my music flashcard audio" on storage.objects;
create policy "upload my music flashcard audio"
  on storage.objects for insert
  with check (
    bucket_id = 'music-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "delete my music flashcard audio" on storage.objects;
create policy "delete my music flashcard audio"
  on storage.objects for delete
  using (
    bucket_id = 'music-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
