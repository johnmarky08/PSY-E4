-- =============================================================================
-- Deletes ALL learning content and activity, and KEEPS every user account.
-- Run it by hand in the SQL Editor, then run supabase/.bundle/setup.sql, which loads
-- the 10 PSY E4 default modules again (this wipe + setup = reset content to the defaults).
--
-- Kept:    auth.users, public.profiles (roles, usernames, avatars), public.app_settings,
--          private.rate_limits (short-lived counters).
-- Deleted: modules (with their sections, key terms, questions, flashcards, authors,
--          tags), categories, subjects, tags, challenges, quiz attempts (so leaderboards
--          restart from zero), reading and flashcard progress, and the audit log.
--
-- Storage FILES are not deleted (Supabase blocks deleting them via SQL). Old module
-- pictures and source files stay in the `module-images` and `module-originals`
-- buckets until you empty them in Dashboard -> Storage; nothing links to them anymore.
-- =============================================================================

delete from public.quiz_attempts;      -- quiz_attempt_items cascade
delete from public.flashcard_progress;
delete from public.reading_progress;
delete from public.challenges;         -- challenge_modules cascade
delete from public.modules;            -- sections, key_terms, manual_questions, manual_flashcards,
                                       -- module_authors, module_tags cascade
delete from public.tags;
delete from public.subjects;
delete from public.categories;
delete from public.audit_log;
