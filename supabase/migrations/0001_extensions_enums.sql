-- 0001 -- extensions, enums, helpers
-- citext lives in the `extensions` schema (Supabase convention; keeps `public` clean
-- and silences the "extension in public" security advisor warning).
create schema if not exists extensions;
create extension if not exists citext with schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;

-- Private schema: never exposed through the Data API (PostgREST only serves
-- the schemas listed in Settings -> API -> Exposed schemas, which is `public`).
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

do $$ begin create type public.app_role as enum ('student', 'admin'); exception when duplicate_object then null; end $$;
do $$ begin create type public.difficulty_level as enum ('beginner', 'intermediate', 'advanced'); exception when duplicate_object then null; end $$;
do $$ begin create type public.exam_period as enum ('prelims', 'midterms', 'finals'); exception when duplicate_object then null; end $$;
do $$ begin create type public.module_status as enum ('draft', 'published'); exception when duplicate_object then null; end $$;
do $$ begin create type public.question_mix as enum ('auto_and_manual', 'manual_only', 'auto_only'); exception when duplicate_object then null; end $$;
do $$ begin create type public.question_type as enum ('multiple_choice', 'identification', 'true_false'); exception when duplicate_object then null; end $$;
do $$ begin create type public.term_source as enum ('bold', 'glossary', 'suggestion'); exception when duplicate_object then null; end $$;
do $$ begin create type public.attempt_mode as enum ('practice', 'weak_spots', 'challenge'); exception when duplicate_object then null; end $$;
do $$ begin create type public.attempt_status as enum ('in_progress', 'finished', 'expired'); exception when duplicate_object then null; end $$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
