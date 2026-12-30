-- Private storage for the study material library (PDFs of a student's notes,
-- book pages and marked tests). Object paths are "<auth user id>/<file id>.pdf";
-- the first folder makes each object readable and writable by its owner only.
-- Safe to run twice.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('study-materials', 'study-materials', false, 33554432, array['application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = 33554432,
  allowed_mime_types = array['application/pdf'];

-- A generous ceiling so one account cannot fill the project's storage.
create or replace function public.study_material_file_count()
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects
  where bucket_id = 'study-materials' and (storage.foldername(name))[1] = auth.uid()::text;
$$;
revoke all on function public.study_material_file_count() from public;
grant execute on function public.study_material_file_count() to authenticated;

drop policy if exists "read my study material" on storage.objects;
create policy "read my study material"
  on storage.objects for select to authenticated
  using (bucket_id = 'study-materials' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "upload my study material" on storage.objects;
create policy "upload my study material"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'study-materials'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.study_material_file_count() < 150
  );

drop policy if exists "delete my study material" on storage.objects;
create policy "delete my study material"
  on storage.objects for delete to authenticated
  using (bucket_id = 'study-materials' and (storage.foldername(name))[1] = auth.uid()::text);

commit;
