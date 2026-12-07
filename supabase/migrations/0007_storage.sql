-- 0007 -- storage
-- module-images and avatars are public buckets (served from the CDN). No SELECT
-- policies on them, so files cannot be listed/enumerated through the API; only exact
-- URLs work. module-originals (uploaded source documents) is private.

-- Module images are referenced by public URLs in published reading content, so the
-- bucket is forced public even if an older setup created it private.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('module-images', 'module-images', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set
  name = excluded.name,
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'module-originals',
  'module-originals',
  false,
  31457280,
  array[
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/html'
  ]
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- module-images: admins only; path must be {uuid}/{name}.{webp|jpg|jpeg|png}
drop policy if exists module_images_admin_insert on storage.objects;
create policy module_images_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'module-images' and public.is_admin()
              and name ~ '^[0-9a-f-]{36}/(cover-)?[0-9a-f-]{36}\.(webp|jpe?g|png)$');
drop policy if exists module_images_admin_update on storage.objects;
create policy module_images_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'module-images' and public.is_admin());
drop policy if exists module_images_admin_delete on storage.objects;
create policy module_images_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'module-images' and public.is_admin());

-- avatars: owner only, inside their own folder
drop policy if exists avatars_owner_insert on storage.objects;
create policy avatars_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars'
              and (storage.foldername(name))[1] = (select auth.uid())::text
              and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpe?g|png)$'
              and public.is_active_user());
drop policy if exists avatars_owner_update on storage.objects;
create policy avatars_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists avatars_owner_delete on storage.objects;
create policy avatars_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- module-originals: admins may upload, replace, and remove the original documents.
drop policy if exists module_originals_admin_insert on storage.objects;
create policy module_originals_admin_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'module-originals'
    and public.is_active_user()
    and public.is_admin()
    and name ~ '^[0-9a-f-]{36}/(source\.(docx|pdf|pptx)|projection\.html)$'
  );

drop policy if exists module_originals_admin_update on storage.objects;
create policy module_originals_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'module-originals' and public.is_active_user() and public.is_admin())
  with check (
    bucket_id = 'module-originals'
    and public.is_active_user()
    and public.is_admin()
    and name ~ '^[0-9a-f-]{36}/(source\.(docx|pdf|pptx)|projection\.html)$'
  );

drop policy if exists module_originals_admin_delete on storage.objects;
create policy module_originals_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'module-originals' and public.is_active_user() and public.is_admin());

-- Students can read source files only while the corresponding module is published.
-- Signed URLs are generated through this policy and expire after a short interval.
drop policy if exists module_originals_published_read on storage.objects;
create policy module_originals_published_read on storage.objects for select to authenticated
  using (
    bucket_id = 'module-originals'
    and public.is_active_user()
    and (
      public.is_admin()
      or exists (
        select 1
        from public.modules m
        where m.id::text = (storage.foldername(name))[1]
          and m.status = 'published'
          and m.deleted_at is null
      )
    )
  );
