-- Store which source mode feeds each target mode. Existing pairings preserve
-- the prior same-mode behavior (light <- light, dark <- dark).
alter table public.site_themes
  add column if not exists light_source_mode text not null default 'light'
    check (light_source_mode in ('light', 'dark')),
  add column if not exists dark_source_mode text not null default 'dark'
    check (dark_source_mode in ('light', 'dark'));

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
