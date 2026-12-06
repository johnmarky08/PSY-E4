-- Theme palettes now use color tokens only. Keep old migrations immutable, accept
-- palettes without the legacy imageUrl field, and discard stored custom image URLs.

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

-- Presets remain immutable. Custom themes no longer retain user-supplied images.
update public.site_themes
set light_palette = light_palette - 'imageUrl',
    dark_palette = dark_palette - 'imageUrl'
where not is_preset
  and (light_palette ? 'imageUrl' or dark_palette ? 'imageUrl');
