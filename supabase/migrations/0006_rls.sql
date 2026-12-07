-- 0006 -- helpers, grants, policies
--
-- Policies wrap helper calls in a scalar sub-select, `(select public.is_admin())`, so
-- Postgres runs them ONCE per statement (an InitPlan) instead of once per row: the
-- pattern Supabase recommends for RLS. Per-row module visibility is a single set check
-- against the modules the caller can read (modules_read only shows non-admins
-- published, untrashed modules).
--
-- Guests (the anon role) can read what an active student can read: published,
-- non-trashed modules and their sections, key terms, editor flashcards, labels, and
-- running challenges. They never get drafts or trashed content, manual questions (they
-- hold answers), key-term grading columns (accepted_answers / hidden_types), attempts,
-- progress, profiles, settings, or any write. Quizzes for guests are generated and
-- graded by the server (service role); answers never reach the browser before an item
-- is answered.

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

-- Not used by the policies below (they inline the same rule); kept for other callers.
create or replace function public.module_is_visible(mid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or (
    public.is_active_user() and exists (
      select 1 from modules m
      where m.id = mid and m.status = 'published' and m.deleted_at is null));
$$;

-- Attempt items (with their answer key) become readable by their owner once the
-- attempt is over, challenges included. Items of an attempt in progress stay hidden.
-- Evaluated per row on purpose: an attempt has at most a few dozen items.
create or replace function public.attempt_items_visible(aid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1
    from quiz_attempts a
    where a.id = aid
      and a.user_id = auth.uid()
      and a.status <> 'in_progress');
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

-- The anon key can do nothing with any table (guest reads are granted further down).
revoke all on all tables in schema public from anon;
-- RLS does not apply to TRUNCATE; never allow it from the API roles.
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- Profiles: users may only change these columns; never insert/delete directly.
revoke insert, update, delete on public.profiles from authenticated;
-- (avatar_url is NOT user-writable: it is set by the uploadAvatarPath action via the
-- service role after verifying the file is in the user's own avatars/ folder.
-- active_session_id is written by the service role only, see 0002.)
-- tutorial_prompt_completed: a user may mark their own tutorial invitation complete.
grant update (username, display_name, course, year_level, section, tutorial_prompt_completed)
  on public.profiles to authenticated;

-- Quiz rows are written only by the service role (server actions).
revoke insert, update, delete on public.quiz_attempts, public.quiz_attempt_items from authenticated;

-- Student-authored flashcards: owner only (policies below).
revoke all on public.user_flashcards from anon, public;
grant select, insert, update, delete on public.user_flashcards to authenticated;
grant all on public.user_flashcards to service_role;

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
alter table public.user_flashcards    enable row level security;
alter table public.challenges         enable row level security;
alter table public.challenge_modules  enable row level security;
alter table public.quiz_attempts      enable row level security;
alter table public.quiz_attempt_items enable row level security;
alter table public.flashcard_progress enable row level security;
alter table public.reading_progress   enable row level security;

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select public.is_active_user()))
  with check (id = (select auth.uid()));

-- app_settings
drop policy if exists settings_admin_all on public.app_settings;
create policy settings_admin_all on public.app_settings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- labels
drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select to authenticated
  using ((select public.is_active_user()));
drop policy if exists categories_admin on public.categories;
create policy categories_admin on public.categories for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists subjects_read on public.subjects;
create policy subjects_read on public.subjects for select to authenticated
  using ((select public.is_active_user()));
drop policy if exists subjects_admin on public.subjects;
create policy subjects_admin on public.subjects for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists tags_read on public.tags;
create policy tags_read on public.tags for select to authenticated
  using ((select public.is_active_user()));
drop policy if exists tags_admin on public.tags;
create policy tags_admin on public.tags for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- modules
drop policy if exists modules_read on public.modules;
create policy modules_read on public.modules for select to authenticated
  using ((select public.is_admin())
         or ((select public.is_active_user()) and status = 'published' and deleted_at is null));
drop policy if exists modules_admin on public.modules;
create policy modules_admin on public.modules for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- children of modules: visible when the parent module is visible to the caller
drop policy if exists module_authors_read on public.module_authors;
create policy module_authors_read on public.module_authors for select to authenticated
  using ((select public.is_admin())
         or ((select public.is_active_user()) and module_id in (
               select m.id from public.modules m
               where m.status = 'published' and m.deleted_at is null)));
drop policy if exists module_authors_admin on public.module_authors;
create policy module_authors_admin on public.module_authors for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists module_tags_read on public.module_tags;
create policy module_tags_read on public.module_tags for select to authenticated
  using ((select public.is_admin())
         or ((select public.is_active_user()) and module_id in (
               select m.id from public.modules m
               where m.status = 'published' and m.deleted_at is null)));
drop policy if exists module_tags_admin on public.module_tags;
create policy module_tags_admin on public.module_tags for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists sections_read on public.sections;
create policy sections_read on public.sections for select to authenticated
  using ((select public.is_admin())
         or (deleted_at is null and (select public.is_active_user()) and module_id in (
               select m.id from public.modules m
               where m.status = 'published' and m.deleted_at is null)));
drop policy if exists sections_admin on public.sections;
create policy sections_admin on public.sections for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists key_terms_read on public.key_terms;
create policy key_terms_read on public.key_terms for select to authenticated
  using ((select public.is_admin())
         or (is_enabled and (select public.is_active_user()) and module_id in (
               select m.id from public.modules m
               where m.status = 'published' and m.deleted_at is null)));
drop policy if exists key_terms_admin on public.key_terms;
create policy key_terms_admin on public.key_terms for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists manual_questions_admin on public.manual_questions;
create policy manual_questions_admin on public.manual_questions for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists manual_flashcards_read on public.manual_flashcards;
create policy manual_flashcards_read on public.manual_flashcards for select to authenticated
  using ((select public.is_admin())
         or ((select public.is_active_user()) and module_id in (
               select m.id from public.modules m
               where m.status = 'published' and m.deleted_at is null)));
drop policy if exists manual_flashcards_admin on public.manual_flashcards;
create policy manual_flashcards_admin on public.manual_flashcards for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- student-authored flashcards
drop policy if exists user_flashcards_read_own on public.user_flashcards;
create policy user_flashcards_read_own on public.user_flashcards for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_active_user()));
drop policy if exists user_flashcards_insert_own on public.user_flashcards;
create policy user_flashcards_insert_own on public.user_flashcards for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_active_user()));
drop policy if exists user_flashcards_update_own on public.user_flashcards;
create policy user_flashcards_update_own on public.user_flashcards for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_active_user()))
  with check (user_id = (select auth.uid()) and (select public.is_active_user()));
drop policy if exists user_flashcards_delete_own on public.user_flashcards;
create policy user_flashcards_delete_own on public.user_flashcards for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.is_active_user()));

-- challenges
drop policy if exists challenges_read on public.challenges;
create policy challenges_read on public.challenges for select to authenticated
  using ((select public.is_admin()) or ((select public.is_active_user()) and is_active
         and starts_at <= now() and (ends_at is null or ends_at > now())));
drop policy if exists challenges_admin on public.challenges;
create policy challenges_admin on public.challenges for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Hardening: only reveal the modules of challenges the caller can see.
drop policy if exists challenge_modules_read on public.challenge_modules;
create policy challenge_modules_read on public.challenge_modules for select to authenticated
  using ((select public.is_admin()) or ((select public.is_active_user()) and exists (
    select 1 from public.challenges c where c.id = challenge_id)));
drop policy if exists challenge_modules_admin on public.challenge_modules;
create policy challenge_modules_admin on public.challenge_modules for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- attempts (no insert/update policies: service role only)
drop policy if exists attempts_read on public.quiz_attempts;
create policy attempts_read on public.quiz_attempts for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists attempt_items_read on public.quiz_attempt_items;
create policy attempt_items_read on public.quiz_attempt_items for select to authenticated
  using (public.attempt_items_visible(attempt_id));

-- progress
drop policy if exists flashcard_progress_own on public.flashcard_progress;
create policy flashcard_progress_own on public.flashcard_progress for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select public.is_active_user()));
drop policy if exists flashcard_progress_admin_read on public.flashcard_progress;
create policy flashcard_progress_admin_read on public.flashcard_progress for select to authenticated
  using ((select public.is_admin()));
drop policy if exists reading_progress_own on public.reading_progress;
create policy reading_progress_own on public.reading_progress for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select public.is_active_user()));
drop policy if exists reading_progress_admin_read on public.reading_progress;
create policy reading_progress_admin_read on public.reading_progress for select to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Guests (anon): read-only access to published content
-- ---------------------------------------------------------------------------
-- labels
grant select on public.categories, public.subjects, public.tags to anon;
drop policy if exists categories_guest_read on public.categories;
create policy categories_guest_read on public.categories for select to anon using (true);
drop policy if exists subjects_guest_read on public.subjects;
create policy subjects_guest_read on public.subjects for select to anon using (true);
drop policy if exists tags_guest_read on public.tags;
create policy tags_guest_read on public.tags for select to anon using (true);

-- modules and their children (published and not trashed only)
grant select on public.modules, public.module_authors, public.module_tags,
  public.sections, public.manual_flashcards to anon;
drop policy if exists modules_guest_read on public.modules;
create policy modules_guest_read on public.modules for select to anon
  using (status = 'published' and deleted_at is null);
drop policy if exists module_authors_guest_read on public.module_authors;
create policy module_authors_guest_read on public.module_authors for select to anon
  using (module_id in (
    select m.id from public.modules m where m.status = 'published' and m.deleted_at is null));
drop policy if exists module_tags_guest_read on public.module_tags;
create policy module_tags_guest_read on public.module_tags for select to anon
  using (module_id in (
    select m.id from public.modules m where m.status = 'published' and m.deleted_at is null));
drop policy if exists sections_guest_read on public.sections;
create policy sections_guest_read on public.sections for select to anon
  using (deleted_at is null and module_id in (
    select m.id from public.modules m where m.status = 'published' and m.deleted_at is null));
drop policy if exists manual_flashcards_guest_read on public.manual_flashcards;
create policy manual_flashcards_guest_read on public.manual_flashcards for select to anon
  using (module_id in (
    select m.id from public.modules m where m.status = 'published' and m.deleted_at is null));

-- key terms: reading columns only, never the grading columns
grant select (id, module_id, section_id, term, normalized, definition, sentence, source, is_enabled)
  on public.key_terms to anon;
drop policy if exists key_terms_guest_read on public.key_terms;
create policy key_terms_guest_read on public.key_terms for select to anon
  using (is_enabled and module_id in (
    select m.id from public.modules m where m.status = 'published' and m.deleted_at is null));

-- running challenges (guests can play them unranked)
grant select on public.challenges, public.challenge_modules to anon;
drop policy if exists challenges_guest_read on public.challenges;
create policy challenges_guest_read on public.challenges for select to anon
  using (is_active and starts_at <= now() and (ends_at is null or ends_at > now()));
drop policy if exists challenge_modules_guest_read on public.challenge_modules;
create policy challenge_modules_guest_read on public.challenge_modules for select to anon
  using (exists (select 1 from public.challenges c where c.id = challenge_id
                 and c.is_active and c.starts_at <= now() and (c.ends_at is null or c.ends_at > now())));

-- ---------------------------------------------------------------------------
-- Functions called directly or from policies/triggers running as the caller.
grant execute on function public.is_reserved_username(text) to authenticated, service_role;
grant execute on function public.set_updated_at(), public.modules_set_updated_at(),
  public.set_published_at(), public.protect_last_admin(), public.enforce_username_cooldown()
  to authenticated, service_role;
grant execute on function public.is_active_user(), public.is_admin(),
  public.module_is_visible(uuid), public.attempt_items_visible(uuid) to service_role;
