-- 0011 -- retained source documents for uploaded modules

alter table public.modules
  add column if not exists original_format_kind text,
  add column if not exists original_file_path text,
  add column if not exists original_file_name text,
  add column if not exists original_file_mime_type text,
  add column if not exists original_file_size bigint,
  add column if not exists original_projection_path text;

alter table public.modules
  drop constraint if exists modules_original_format_kind_check,
  drop constraint if exists modules_original_file_path_check,
  drop constraint if exists modules_original_file_metadata_check;

alter table public.modules
  add constraint modules_original_format_kind_check
    check (original_format_kind is null or original_format_kind in ('docx', 'pdf', 'pptx')),
  add constraint modules_original_file_path_check
    check (
      (original_file_path is null and original_format_kind is null)
      or (
        original_file_path is not null
        and original_format_kind is not null
        and original_file_path = id::text || '/source.' || original_format_kind
      )
    ),
  add constraint modules_original_file_metadata_check
    check (
      (
        original_format_kind is null
        and original_file_path is null
        and original_file_name is null
        and original_file_mime_type is null
        and original_file_size is null
        and original_projection_path is null
      )
      or (
        original_format_kind is not null
        and original_file_path is not null
        and original_file_name is not null
        and char_length(original_file_name) between 1 and 240
        and original_file_mime_type is not null
        and original_file_size is not null
        and original_file_size between 1 and 31457280
        and (
          (
            original_format_kind = 'docx'
            and original_file_mime_type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            and original_projection_path is not null
            and original_projection_path = id::text || '/projection.html'
          )
          or (
            original_format_kind = 'pdf'
            and original_file_mime_type = 'application/pdf'
            and original_projection_path is null
          )
          or (
            original_format_kind = 'pptx'
            and original_file_mime_type = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
            and original_projection_path is not null
            and original_projection_path = id::text || '/projection.html'
          )
        )
      )
    );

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

-- Original documents are private. Authenticated admins may upload, replace, and remove them.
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
