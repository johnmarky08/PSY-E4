-- 0002 -- users and settings

create table if not exists public.app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

insert into public.app_settings (key, value) values
  ('allowed_email_domains',       '[]'),
  ('leaderboard_show_real_names', 'false'),
  ('trash_retention_days',        '30')
on conflict (key) do nothing;

create table if not exists public.profiles (
  id                        uuid primary key references auth.users (id) on delete cascade,
  username                  extensions.citext not null unique
                              check (username::text ~ '^[a-z0-9_.]{3,20}$'),
  display_name              text not null check (char_length(display_name) between 1 and 60),
  -- Hardening: only https URLs (blocks javascript:/data: URLs set through the Data API).
  -- The one exception is the PSY E4 logo in the app's public/ folder, which setup.sql
  -- gives the default admin. avatar_url is not user-writable (column grant), so only
  -- the service role or the setup script can store a value.
  avatar_url                text constraint profiles_avatar_url_check check (
                              avatar_url is null
                              or avatar_url = '/psy-e4-logo.png'
                              or (avatar_url ~ '^https://' and char_length(avatar_url) <= 500)),
  course                    text check (char_length(course) <= 80),
  year_level                smallint check (year_level between 1 and 6),
  section                   text check (char_length(section) <= 20),
  role                      public.app_role not null default 'student',
  is_active                 boolean not null default true,
  onboarded                 boolean not null default true, -- kept from the spec; always true (no OAuth onboarding)
  username_changed_at       timestamptz,
  -- First-login tutorial invitation: pending for new profiles.
  tutorial_prompt_completed boolean not null default false,
  -- One active session per account. Signing in records the new session here and
  -- revokes the account's other sessions; the app then rejects any session whose JWT
  -- session_id differs, so an older device is signed out with a notice. Null means
  -- "not claimed yet" and is allowed until the next sign-in. Written only by the
  -- service role: it is deliberately NOT in the authenticated role's column grant, so
  -- a replaced device can never claim the account back without signing in again.
  active_session_id         uuid,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role) where role = 'admin';

create or replace trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Usernames nobody may register (impersonation risk). Keep in sync with
-- RESERVED_USERNAMES in src/lib/server/auth-helpers.ts.
create or replace function public.is_reserved_username(u text)
returns boolean language sql immutable set search_path = '' as $$
  select lower(u) = any (array['admin','administrator','root','support','help','psychquest',
                               'psye4','psy_e4','psy.e4',
                               'moderator','mod','system','staff','teacher']);
$$;

-- New auth user -> profile. Email/password sign-up only: any other provider
-- (Google, GitHub, ...) is rejected, so enabling one by mistake can't create
-- accounts. Also enforces the email-domain allow list and username rules.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare
  domains      text[];
  email_domain text := lower(split_part(new.email, '@', 2));
  provider     text := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
  uname        text := lower(new.raw_user_meta_data ->> 'username');
  dname        text;
begin
  if provider <> 'email' then
    raise exception 'PROVIDER_NOT_ALLOWED';
  end if;

  select array(select jsonb_array_elements_text(value)) into domains
  from app_settings where key = 'allowed_email_domains';
  if coalesce(cardinality(domains), 0) > 0 and not (email_domain = any (domains)) then
    raise exception 'EMAIL_DOMAIN_NOT_ALLOWED';
  end if;

  if uname is null or uname !~ '^[a-z0-9_.]{3,20}$' then
    raise exception 'INVALID_USERNAME';
  elsif public.is_reserved_username(uname) or exists (select 1 from profiles where username = uname) then
    raise exception 'USERNAME_TAKEN';
  end if;

  -- strip control characters and blank names
  dname := nullif(btrim(regexp_replace(coalesce(new.raw_user_meta_data ->> 'display_name', ''),
                                       '[[:cntrl:]]', '', 'g')), '');

  insert into profiles (id, username, display_name, avatar_url, onboarded)
  values (new.id, uname, left(coalesce(dname, uname), 60), null, true);
  return new;
end $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create or replace trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Never remove or demote the last active admin.
create or replace function public.protect_last_admin()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.role = 'admin' and old.is_active and (
       tg_op = 'DELETE'
    or (tg_op = 'UPDATE' and (new.role <> 'admin' or not new.is_active))
  ) then
    -- Lock admin rows so two concurrent demotions cannot both pass.
    perform 1 from public.profiles where role = 'admin' and is_active for update;
    if not exists (select 1 from public.profiles
                   where role = 'admin' and is_active and id <> old.id) then
      raise exception 'LAST_ADMIN';
    end if;
  end if;
  return coalesce(new, old);
end $$;

create or replace trigger profiles_protect_last_admin before update or delete on public.profiles
  for each row execute function public.protect_last_admin();
