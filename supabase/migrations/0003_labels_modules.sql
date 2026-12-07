-- 0003 -- labels and modules

create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (char_length(name) between 1 and 60),
  slug       text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  position   int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.subjects (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  name        text not null check (char_length(name) between 1 and 80),
  slug        text not null check (slug ~ '^[a-z0-9-]{1,80}$'),
  position    int not null default 0,
  created_at  timestamptz not null default now(),
  unique (category_id, slug)
);

create table if not exists public.tags (
  id         uuid primary key default gen_random_uuid(),
  name       extensions.citext not null unique check (char_length(name::text) between 1 and 40),
  slug       text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.modules (
  id                       uuid primary key default gen_random_uuid(),
  slug                     text not null unique check (slug ~ '^[a-z0-9-]{1,100}$'),
  title                    text not null check (char_length(title) between 1 and 160),
  subtitle                 text check (char_length(subtitle) <= 200),
  subject_id               uuid references public.subjects (id) on delete set null,
  difficulty               public.difficulty_level,
  year_levels              smallint[] not null default '{}',
  exam_periods             public.exam_period[] not null default '{}',
  cover_path               text check (cover_path is null or char_length(cover_path) <= 200),
  footer                   jsonb,
  status                   public.module_status not null default 'draft',
  question_mix             public.question_mix not null default 'auto_and_manual',
  published_at             timestamptz,
  deleted_at               timestamptz,
  editing_by               uuid references public.profiles (id) on delete set null,
  editing_heartbeat_at     timestamptz,
  created_by               uuid references public.profiles (id) on delete set null,
  updated_by               uuid references public.profiles (id) on delete set null,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  -- Retained source document of an uploaded module (private bucket module-originals).
  original_format_kind     text,
  original_file_path       text,
  original_file_name       text,
  original_file_mime_type  text,
  original_file_size       bigint,
  original_projection_path text,
  search                   tsvector generated always as (
                             setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
                             setweight(to_tsvector('english', coalesce(subtitle, '')), 'B')
                           ) stored,
  constraint modules_original_format_kind_check
    check (original_format_kind is null or original_format_kind in ('docx', 'pdf', 'pptx')),
  constraint modules_original_file_path_check
    check (
      (original_file_path is null and original_format_kind is null)
      or (
        original_file_path is not null
        and original_format_kind is not null
        and original_file_path = id::text || '/source.' || original_format_kind
      )
    ),
  constraint modules_original_file_metadata_check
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
    )
);

create index if not exists modules_subject_idx on public.modules (subject_id);
create index if not exists modules_status_idx  on public.modules (status) where deleted_at is null;
create index if not exists modules_search_idx  on public.modules using gin (search);
create index if not exists modules_year_idx    on public.modules using gin (year_levels);
create index if not exists modules_exam_idx    on public.modules using gin (exam_periods);

-- updated_at is the optimistic-concurrency token for the editor. Edit-lock
-- heartbeats (editing_by / editing_heartbeat_at) must NOT bump it, otherwise
-- every 30-second heartbeat would make the next save fail with CONFLICT.
-- (An explicit `set updated_at = ...` counts as a change, which is how
-- save_module_content forces a new token even when only sections changed.)
create or replace function public.modules_set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (to_jsonb(new) - array['editing_by','editing_heartbeat_at','search'])
     is distinct from
     (to_jsonb(old) - array['editing_by','editing_heartbeat_at','search']) then
    new.updated_at := now();
  else
    new.updated_at := old.updated_at;
  end if;
  return new;
end $$;

create or replace trigger modules_updated_at before update on public.modules
  for each row execute function public.modules_set_updated_at();

create or replace function public.set_published_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    new.published_at := now();
  end if;
  return new;
end $$;

create or replace trigger modules_published_at before insert or update on public.modules
  for each row execute function public.set_published_at();

create table if not exists public.module_authors (
  id        uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete cascade,
  name      text not null check (char_length(name) between 1 and 100),
  position  int not null default 0
);

create index if not exists module_authors_module_idx on public.module_authors (module_id, position);

create table if not exists public.module_tags (
  module_id uuid not null references public.modules (id) on delete cascade,
  tag_id    uuid not null references public.tags (id) on delete cascade,
  primary key (module_id, tag_id)
);
create index if not exists module_tags_tag_idx on public.module_tags (tag_id);

create table if not exists public.sections (
  id           uuid primary key default gen_random_uuid(),
  module_id    uuid not null references public.modules (id) on delete cascade,
  position     int not null,
  title        text check (char_length(title) <= 200),
  content      jsonb not null default '{"type":"doc","content":[]}',
  content_text text not null default '',
  deleted_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  search       tsvector generated always as (
                 setweight(to_tsvector('english', coalesce(title, '')), 'B') ||
                 setweight(to_tsvector('english', content_text), 'C')
               ) stored
);

create index if not exists sections_module_idx on public.sections (module_id, position) where deleted_at is null;
create index if not exists sections_search_idx on public.sections using gin (search);

create or replace trigger sections_updated_at before update on public.sections
  for each row execute function public.set_updated_at();
