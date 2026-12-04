-- 0006 -- helpers, grants, policies

-- Helpers (security definer so they can read profiles without RLS recursion)
create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and is_active);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles
                 where id = auth.uid() and role = 'admin' and is_active);
$$;

create or replace function public.module_is_visible(mid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or (
    public.is_active_user() and exists (
      select 1 from modules m
      where m.id = mid and m.status = 'published' and m.deleted_at is null));
$$;

-- Hardening (decision: challenge answers stay hidden until the challenge's
-- ends_at; challenges without an end date never reveal answers). Practice and
-- weak-spots items become readable by their owner once the attempt is over.
create or replace function public.attempt_items_visible(aid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1
    from quiz_attempts a
    left join challenges c on c.id = a.challenge_id
    where a.id = aid
      and a.user_id = auth.uid()
      and a.status <> 'in_progress'
      and (a.mode <> 'challenge' or (c.ends_at is not null and c.ends_at <= now())));
$$;

revoke execute on function public.is_active_user(), public.is_admin(),
  public.module_is_visible(uuid), public.attempt_items_visible(uuid) from anon, public;
grant execute on function public.is_active_user(), public.is_admin(),
  public.module_is_visible(uuid), public.attempt_items_visible(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Table privileges (defense in depth on top of RLS)
-- ---------------------------------------------------------------------------
-- Explicit base grants: newer Supabase projects do NOT auto-grant table access to the
-- API roles, so grant what the app needs here; RLS then decides which rows. The
-- revokes below narrow these down again (re-running this file keeps the same result).
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- The anon key can do nothing with any table.
revoke all on all tables in schema public from anon;
-- RLS does not apply to TRUNCATE; never allow it from the API roles.
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- Profiles: users may only change these columns; never insert/delete directly.
revoke insert, update, delete on public.profiles from authenticated;
-- (avatar_url is NOT user-writable: it is set by the uploadAvatarPath action via the
-- service role after verifying the file is in the user's own avatars/ folder.)
grant update (username, display_name, course, year_level, section)
  on public.profiles to authenticated;

-- Quiz rows are written only by the service role (server actions).
revoke insert, update, delete on public.quiz_attempts, public.quiz_attempt_items from authenticated;

-- 30-day username cooldown (admins via service role are exempt because auth.uid() is null)
create or replace function public.enforce_username_cooldown()
returns trigger language plpgsql set search_path = '' as $$
-- also blocks reserved names for user-initiated changes
begin
  if new.username is distinct from old.username then
    if auth.uid() is not null and public.is_reserved_username(new.username::text) then
      raise exception 'USERNAME_TAKEN';
    end if;
    if auth.uid() is not null and old.username_changed_at > now() - interval '30 days' then
      raise exception 'USERNAME_COOLDOWN';
    end if;
    new.username_changed_at := now();
  end if;
  return new;
end $$;

create or replace trigger profiles_username_cooldown before update on public.profiles
  for each row execute function public.enforce_username_cooldown();

-- Enable RLS everywhere
alter table public.app_settings       enable row level security;
alter table public.profiles           enable row level security;
alter table public.categories         enable row level security;
alter table public.subjects           enable row level security;
alter table public.tags               enable row level security;
alter table public.modules            enable row level security;
alter table public.module_authors     enable row level security;
alter table public.module_tags        enable row level security;
alter table public.sections           enable row level security;
alter table public.key_terms          enable row level security;
alter table public.manual_questions   enable row level security;
alter table public.manual_flashcards  enable row level security;
alter table public.challenges         enable row level security;
alter table public.challenge_modules  enable row level security;
alter table public.quiz_attempts      enable row level security;
alter table public.quiz_attempt_items enable row level security;
alter table public.flashcard_progress enable row level security;
alter table public.reading_progress   enable row level security;

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and public.is_active_user())
  with check (id = (select auth.uid()));

-- app_settings
drop policy if exists settings_admin_all on public.app_settings;
create policy settings_admin_all on public.app_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- labels
drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select to authenticated using (public.is_active_user());
drop policy if exists categories_admin on public.categories;
create policy categories_admin on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists subjects_read on public.subjects;
create policy subjects_read on public.subjects for select to authenticated using (public.is_active_user());
drop policy if exists subjects_admin on public.subjects;
create policy subjects_admin on public.subjects for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists tags_read on public.tags;
create policy tags_read on public.tags for select to authenticated using (public.is_active_user());
drop policy if exists tags_admin on public.tags;
create policy tags_admin on public.tags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- modules
drop policy if exists modules_read on public.modules;
create policy modules_read on public.modules for select to authenticated
  using (public.is_admin()
         or (public.is_active_user() and status = 'published' and deleted_at is null));
drop policy if exists modules_admin on public.modules;
create policy modules_admin on public.modules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- children of modules
drop policy if exists module_authors_read on public.module_authors;
create policy module_authors_read on public.module_authors for select to authenticated
  using (public.module_is_visible(module_id));
drop policy if exists module_authors_admin on public.module_authors;
create policy module_authors_admin on public.module_authors for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists module_tags_read on public.module_tags;
create policy module_tags_read on public.module_tags for select to authenticated
  using (public.module_is_visible(module_id));
drop policy if exists module_tags_admin on public.module_tags;
create policy module_tags_admin on public.module_tags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists sections_read on public.sections;
create policy sections_read on public.sections for select to authenticated
  using (public.is_admin() or (deleted_at is null and public.module_is_visible(module_id)));
drop policy if exists sections_admin on public.sections;
create policy sections_admin on public.sections for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists key_terms_read on public.key_terms;
create policy key_terms_read on public.key_terms for select to authenticated
  using (public.is_admin() or (is_enabled and public.module_is_visible(module_id)));
drop policy if exists key_terms_admin on public.key_terms;
create policy key_terms_admin on public.key_terms for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists manual_questions_admin on public.manual_questions;
create policy manual_questions_admin on public.manual_questions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists manual_flashcards_read on public.manual_flashcards;
create policy manual_flashcards_read on public.manual_flashcards for select to authenticated
  using (public.module_is_visible(module_id));
drop policy if exists manual_flashcards_admin on public.manual_flashcards;
create policy manual_flashcards_admin on public.manual_flashcards for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- challenges
drop policy if exists challenges_read on public.challenges;
create policy challenges_read on public.challenges for select to authenticated
  using (public.is_admin() or (public.is_active_user() and is_active
         and starts_at <= now() and (ends_at is null or ends_at > now())));
drop policy if exists challenges_admin on public.challenges;
create policy challenges_admin on public.challenges for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Hardening: only reveal the modules of challenges the caller can see.
drop policy if exists challenge_modules_read on public.challenge_modules;
create policy challenge_modules_read on public.challenge_modules for select to authenticated
  using (public.is_admin() or (public.is_active_user() and exists (
    select 1 from public.challenges c where c.id = challenge_id)));
drop policy if exists challenge_modules_admin on public.challenge_modules;
create policy challenge_modules_admin on public.challenge_modules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- attempts (no insert/update policies: service role only)
drop policy if exists attempts_read on public.quiz_attempts;
create policy attempts_read on public.quiz_attempts for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists attempt_items_read on public.quiz_attempt_items;
create policy attempt_items_read on public.quiz_attempt_items for select to authenticated
  using (public.attempt_items_visible(attempt_id));

-- progress
drop policy if exists flashcard_progress_own on public.flashcard_progress;
create policy flashcard_progress_own on public.flashcard_progress for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_active_user());
drop policy if exists flashcard_progress_admin_read on public.flashcard_progress;
create policy flashcard_progress_admin_read on public.flashcard_progress for select to authenticated
  using (public.is_admin());
drop policy if exists reading_progress_own on public.reading_progress;
create policy reading_progress_own on public.reading_progress for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_active_user());
drop policy if exists reading_progress_admin_read on public.reading_progress;
create policy reading_progress_admin_read on public.reading_progress for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Functions called directly or from policies/triggers running as the caller.
grant execute on function public.is_reserved_username(text) to authenticated, service_role;
grant execute on function public.set_updated_at(), public.modules_set_updated_at(),
  public.set_published_at(), public.protect_last_admin(), public.enforce_username_cooldown()
  to authenticated, service_role;
grant execute on function public.is_active_user(), public.is_admin(),
  public.module_is_visible(uuid), public.attempt_items_visible(uuid) to service_role;
