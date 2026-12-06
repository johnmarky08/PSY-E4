-- 0016 -- RLS performance for many simultaneous users (same access rules, far less work).
--
-- Postgres evaluates a bare function call in a policy once PER ROW. The helpers
-- is_admin() / is_active_user() each look up the caller's profile, and
-- module_is_visible(module_id) calls both of them plus a modules lookup, so
-- reading the ~250 key terms of a module meant ~1,000 extra profile lookups.
--
-- Wrapping a call in a scalar sub-select, `(select public.is_admin())`, lets the
-- planner run it ONCE per statement (an InitPlan) and reuse the result: the
-- pattern Supabase recommends for RLS. Per-row module visibility becomes a
-- single set check against the modules the caller can read.
--
-- Who can read or write what is unchanged:
--   * module_is_visible(mid) = is_admin() or (is_active_user() and the module is
--     published and not trashed). The replacement below reads public.modules as
--     the caller, and modules_read only lets non-admins see published, untrashed
--     modules, so the result is identical. The function itself is kept: other
--     code may call it.
--   * attempt_items_visible(attempt_id) is left per row on purpose: it must see
--     ended challenges, which challenges_read hides from students. An attempt has
--     at most a few dozen items, so the cost is small.
-- Safe to re-run.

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

-- challenges
drop policy if exists challenges_read on public.challenges;
create policy challenges_read on public.challenges for select to authenticated
  using ((select public.is_admin()) or ((select public.is_active_user()) and is_active
         and starts_at <= now() and (ends_at is null or ends_at > now())));
drop policy if exists challenges_admin on public.challenges;
create policy challenges_admin on public.challenges for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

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

-- audit log
drop policy if exists audit_log_admin_read on public.audit_log;
create policy audit_log_admin_read on public.audit_log for select to authenticated
  using ((select public.is_admin()));

-- Weekly leaderboard (dashboard, challenge page): finished challenge attempts of one week.
create index if not exists quiz_attempts_weekly_board_idx on public.quiz_attempts (week_start, challenge_id)
  where mode = 'challenge' and status = 'finished' and counts_for_weekly;

-- Attempt history per user and mode (practice / challenge lists).
create index if not exists quiz_attempts_user_mode_idx on public.quiz_attempts (user_id, mode, started_at desc);

-- Key terms of a module that are enabled (reader, flashcards, quiz builder).
create index if not exists key_terms_module_enabled_idx on public.key_terms (module_id) where is_enabled;
