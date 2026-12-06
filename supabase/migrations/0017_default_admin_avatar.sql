-- 0017 -- Let the default admin account show the PSY E4 logo as its profile picture.
--
-- avatar_url used to accept only https:// URLs (uploads in the avatars bucket).
-- The default admin that setup.sql creates gets '/psy-e4-logo.png', a file in the
-- app's public/ folder, so it needs no Storage object and works on every host.
-- Accounts without a picture keep avatar_url null and the app shows their initial.
-- avatar_url is not user-writable (column grant), so only the service role or the
-- setup script can store this value.
alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check check (
  avatar_url is null
  or avatar_url = '/psy-e4-logo.png'
  or (avatar_url ~ '^https://' and char_length(avatar_url) <= 500)
);
