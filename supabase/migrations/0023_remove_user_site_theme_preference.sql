-- Site themes are managed centrally by admins. Remove the per-profile override
-- introduced in 0020 so account-level theme selection is no longer supported.
alter table public.profiles
  drop column if exists site_theme_id;
