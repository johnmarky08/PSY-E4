-- 0020 -- account-scoped site theme preference
-- A profile may choose a built-in preset or an admin-saved theme. Deleting a
-- saved theme safely returns affected users to the site default.
alter table public.profiles
  add column if not exists site_theme_id uuid
    references public.site_themes (id) on delete set null;

create index if not exists profiles_site_theme_id_idx
  on public.profiles (site_theme_id)
  where site_theme_id is not null;

-- Keep profile writes narrowly scoped: the existing RLS policy still limits
-- this column update to the caller's own profile row.
grant update (site_theme_id) on public.profiles to authenticated;
