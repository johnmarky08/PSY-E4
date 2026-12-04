-- 0007 -- storage
-- Public buckets (served from the CDN). No SELECT policies on storage.objects,
-- so files cannot be listed/enumerated through the API; only exact URLs work.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('module-images', 'module-images', true, 2097152, array['image/webp','image/jpeg','image/png']),
  ('avatars',       'avatars',       true, 524288,  array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;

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
