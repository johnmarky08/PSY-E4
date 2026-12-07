-- 0008 -- admin-managed, paired light/dark site themes
-- Palettes are color tokens only. Each theme's light and dark palette can be
-- connected to a source theme's light or dark palette (light_source_* / dark_source_*).

create or replace function public.is_site_theme_palette(p_palette jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce((jsonb_typeof(p_palette) = 'object'
    and (p_palette ->> 'page') ~ '^#[0-9A-Fa-f]{6}$'
    and (p_palette ->> 'surface') ~ '^#[0-9A-Fa-f]{6}$'
    and (p_palette ->> 'softSurface') ~ '^#[0-9A-Fa-f]{6}$'
    and (p_palette ->> 'text') ~ '^#[0-9A-Fa-f]{6}$'
    and (p_palette ->> 'muted') ~ '^#[0-9A-Fa-f]{6}$'
    and (p_palette ->> 'accent') ~ '^#[0-9A-Fa-f]{6}$'
    and (p_palette ->> 'accentText') ~ '^#[0-9A-Fa-f]{6}$'
    and (p_palette ->> 'border') ~ '^#[0-9A-Fa-f]{6}$'
    and (p_palette ->> 'header') ~ '^#[0-9A-Fa-f]{6}$'
    and (p_palette ->> 'headerText') ~ '^#[0-9A-Fa-f]{6}$'), false);
$$;

revoke all on function public.is_site_theme_palette(jsonb) from public, anon;
grant execute on function public.is_site_theme_palette(jsonb) to authenticated, service_role;

create table if not exists public.site_themes (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null check (char_length(btrim(name)) between 1 and 60),
  description           text not null default '' check (char_length(description) <= 180),
  preset_key            text unique check (preset_key is null or preset_key in ('default', 'grayscale', 'blue')),
  source_preset_key     text check (source_preset_key is null or source_preset_key in ('default', 'grayscale', 'blue')),
  light_source_theme_id uuid references public.site_themes (id) on delete set null,
  dark_source_theme_id  uuid references public.site_themes (id) on delete set null,
  light_source_mode     text not null default 'light' check (light_source_mode in ('light', 'dark')),
  dark_source_mode      text not null default 'dark' check (dark_source_mode in ('light', 'dark')),
  is_preset             boolean not null default false,
  is_active             boolean not null default false,
  light_palette         jsonb not null check (public.is_site_theme_palette(light_palette)),
  dark_palette          jsonb not null check (public.is_site_theme_palette(dark_palette)),
  created_by            uuid references auth.users (id) on delete set null,
  updated_by            uuid references auth.users (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint site_themes_preset_shape check (
    (is_preset and preset_key is not null) or (not is_preset and preset_key is null)
  )
);

create unique index if not exists site_themes_single_active_idx
  on public.site_themes (is_active) where is_active;
create index if not exists site_themes_custom_created_idx
  on public.site_themes (created_at desc) where not is_preset;

-- Keep preset identity and base metadata immutable, while allowing admins to
-- rewire a preset's light/dark sources. A connected preset palette must exactly
-- match the selected source palette; disconnecting preserves its current colors.
create or replace function public.protect_site_theme_presets()
returns trigger language plpgsql set search_path = '' as $$
declare
  source_palette jsonb;
  light_connection_changed boolean;
  dark_connection_changed boolean;
begin
  if tg_op = 'DELETE' then
    if old.is_preset then
      raise exception 'SITE_THEME_PRESET_IMMUTABLE';
    end if;
    return old;
  end if;

  if not old.is_preset then
    return new;
  end if;

  if new.name is distinct from old.name
    or new.description is distinct from old.description
    or new.preset_key is distinct from old.preset_key
    or new.source_preset_key is distinct from old.source_preset_key
    or new.is_preset is distinct from old.is_preset
  then
    raise exception 'SITE_THEME_PRESET_IMMUTABLE';
  end if;

  light_connection_changed :=
    new.light_source_theme_id is distinct from old.light_source_theme_id
    or new.light_source_mode is distinct from old.light_source_mode;
  if light_connection_changed or new.light_palette is distinct from old.light_palette then
    if not light_connection_changed then
      raise exception 'SITE_THEME_PRESET_IMMUTABLE';
    end if;
    if new.light_source_theme_id is null then
      if new.light_palette is distinct from old.light_palette then
        raise exception 'SITE_THEME_PRESET_IMMUTABLE';
      end if;
    else
      select case new.light_source_mode
        when 'light' then source.light_palette
        when 'dark' then source.dark_palette
      end
      into source_palette
      from public.site_themes as source
      where source.id = new.light_source_theme_id;
      if source_palette is null or new.light_palette is distinct from source_palette then
        raise exception 'SITE_THEME_PRESET_IMMUTABLE';
      end if;
    end if;
  end if;

  dark_connection_changed :=
    new.dark_source_theme_id is distinct from old.dark_source_theme_id
    or new.dark_source_mode is distinct from old.dark_source_mode;
  if dark_connection_changed or new.dark_palette is distinct from old.dark_palette then
    if not dark_connection_changed then
      raise exception 'SITE_THEME_PRESET_IMMUTABLE';
    end if;
    if new.dark_source_theme_id is null then
      if new.dark_palette is distinct from old.dark_palette then
        raise exception 'SITE_THEME_PRESET_IMMUTABLE';
      end if;
    else
      select case new.dark_source_mode
        when 'light' then source.light_palette
        when 'dark' then source.dark_palette
      end
      into source_palette
      from public.site_themes as source
      where source.id = new.dark_source_theme_id;
      if source_palette is null or new.dark_palette is distinct from source_palette then
        raise exception 'SITE_THEME_PRESET_IMMUTABLE';
      end if;
    end if;
  end if;

  return new;
end $$;

drop trigger if exists site_themes_protect_presets on public.site_themes;
create trigger site_themes_protect_presets
  before update or delete on public.site_themes
  for each row execute function public.protect_site_theme_presets();

drop trigger if exists site_themes_updated_at on public.site_themes;
create trigger site_themes_updated_at before update on public.site_themes
  for each row execute function public.set_updated_at();

alter table public.site_themes enable row level security;
revoke all on public.site_themes from anon;
grant select, insert, update, delete on public.site_themes to authenticated;
grant all on public.site_themes to service_role;
drop policy if exists site_themes_admin_all on public.site_themes;
create policy site_themes_admin_all on public.site_themes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.activate_site_theme(p_theme_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if not exists (select 1 from public.site_themes where id = p_theme_id) then
    raise exception 'NOT_FOUND';
  end if;

  update public.site_themes
    set is_active = false, updated_by = auth.uid()
    where is_active and id <> p_theme_id;
  update public.site_themes
    set is_active = true, updated_by = auth.uid()
    where id = p_theme_id;
end $$;

revoke execute on function public.activate_site_theme(uuid) from public, anon;
grant execute on function public.activate_site_theme(uuid) to authenticated;

insert into public.site_themes (
  id, name, description, preset_key, light_source_theme_id, dark_source_theme_id,
  is_preset, is_active, light_palette, dark_palette
) values
(
  '00000000-0000-4000-8000-000000000001',
  'Default Botanical',
  'The current PSY E4 green palette and its connected dark mode.',
  'default', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', true, true,
  '{"page":"#F3F6F0","surface":"#FFFFFF","softSurface":"#FCFDFB","text":"#0F2E12","muted":"#606F49","accent":"#245A1F","accentText":"#FFFFFF","border":"#DDEAD1","header":"#0F2E12","headerText":"#FFFFFF"}'::jsonb,
  '{"page":"#0B170D","surface":"#132516","softSurface":"#102013","text":"#EAF4E2","muted":"#9EB98D","accent":"#3F7A2E","accentText":"#FFFFFF","border":"#28462D","header":"#0D1A0F","headerText":"#ECF6E5"}'::jsonb
),
(
  '00000000-0000-4000-8000-000000000002',
  'Soft Gray',
  'A calm grayscale and white palette with a balanced dark pairing.',
  'grayscale', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', true, false,
  '{"page":"#F1F2F4","surface":"#FFFFFF","softSurface":"#F8F9FA","text":"#22252B","muted":"#636A75","accent":"#4B5563","accentText":"#FFFFFF","border":"#D8DCE2","header":"#272B33","headerText":"#FFFFFF"}'::jsonb,
  '{"page":"#111318","surface":"#1B1E25","softSurface":"#171A20","text":"#F1F3F6","muted":"#B0B6C1","accent":"#8295B3","accentText":"#111318","border":"#373C47","header":"#191C23","headerText":"#F1F3F6"}'::jsonb
),
(
  '00000000-0000-4000-8000-000000000003',
  'Clear Blue',
  'A bright blue study palette paired with a deep navy dark mode.',
  'blue', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', true, false,
  '{"page":"#EFF6FF","surface":"#FFFFFF","softSurface":"#F7FAFF","text":"#142B4A","muted":"#5D718F","accent":"#2463A9","accentText":"#FFFFFF","border":"#C6D8EF","header":"#163B67","headerText":"#FFFFFF"}'::jsonb,
  '{"page":"#0D1726","surface":"#14243A","softSurface":"#101F33","text":"#EAF2FF","muted":"#AFC2DD","accent":"#68A7F5","accentText":"#0D1726","border":"#2A4260","header":"#10233D","headerText":"#EAF2FF"}'::jsonb
)
on conflict (preset_key) do nothing;
