-- =============================================================================
-- DANGER: wipes ALL PSY E4 data AND every user account (auth.users),
-- so the migrations can then build a completely fresh database.
-- Run it by hand in the SQL Editor, then run supabase/.bundle/setup.sql to rebuild
-- everything (modules and the default admin account included).
-- Storage FILES are not deleted here (Supabase blocks deleting them via SQL);
-- empty `module-images`, `module-originals`, and `avatars` in Dashboard -> Storage if needed.
-- =============================================================================

-- 1. Our tables (profiles first, so deleting users below doesn't hit triggers)
drop table if exists
  public.user_flashcards,
  public.site_themes,
  public.audit_log,
  public.reading_progress,
  public.flashcard_progress,
  public.quiz_attempt_items,
  public.quiz_attempts,
  public.challenge_modules,
  public.challenges,
  public.manual_flashcards,
  public.manual_questions,
  public.key_terms,
  public.sections,
  public.module_tags,
  public.module_authors,
  public.modules,
  public.tags,
  public.subjects,
  public.categories,
  public.profiles,
  public.app_settings
  cascade;

drop schema if exists private cascade;

-- 2. Trigger on auth.users and our storage policies
drop trigger if exists on_auth_user_created on auth.users;
drop policy if exists module_images_admin_insert on storage.objects;
drop policy if exists module_images_admin_update on storage.objects;
drop policy if exists module_images_admin_delete on storage.objects;
drop policy if exists avatars_owner_insert on storage.objects;
drop policy if exists avatars_owner_update on storage.objects;
drop policy if exists avatars_owner_delete on storage.objects;
drop policy if exists module_originals_admin_insert on storage.objects;
drop policy if exists module_originals_admin_update on storage.objects;
drop policy if exists module_originals_admin_delete on storage.objects;
drop policy if exists module_originals_published_read on storage.objects;

-- 3. Our functions (any signature)
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any (array[
      'set_updated_at','is_reserved_username','handle_new_user','protect_last_admin',
      'modules_set_updated_at','set_published_at','is_active_user','is_admin',
      'module_is_visible','attempt_items_visible','enforce_username_cooldown',
      'get_leaderboard','get_weak_items','get_most_missed_terms','search_content',
      'create_attempt','record_answer','finalize_attempt','finalize_stale_attempts',
      'ping','save_module_content','duplicate_module','rate_limit_hit','rate_limit_reset',
      'get_module_leaderboard','is_site_theme_palette','activate_site_theme',
      'protect_site_theme_presets'])
  loop
    execute format('drop function if exists %s cascade', f.sig);
  end loop;
end $$;

-- 4. Our enum types
drop type if exists
  public.app_role, public.difficulty_level, public.exam_period, public.module_status,
  public.question_mix, public.question_type, public.term_source, public.attempt_mode,
  public.attempt_status
  cascade;

-- 5. Every user account (sessions/identities cascade inside the auth schema)
delete from auth.users;
