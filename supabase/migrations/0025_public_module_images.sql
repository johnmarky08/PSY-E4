-- 0025 -- repair public module image bucket settings
-- Module images are intentionally public and are referenced by public URLs in
-- published reading content. Re-running an older setup must not leave the
-- bucket private simply because it was created before the bucket was public.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'module-images',
  'module-images',
  true,
  2097152,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
  name = excluded.name,
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
