-- 0024 -- first-login tutorial invitation
-- Existing profiles have already landed in the app; suppress a surprise prompt
-- for them while making the invitation pending for newly-created profiles.
alter table public.profiles
  add column if not exists tutorial_prompt_completed boolean not null default true;

alter table public.profiles
  alter column tutorial_prompt_completed set default false;

-- A signed-in user may only mark their own tutorial invitation complete.
-- RLS on profiles_update_own still scopes the row to auth.uid().
grant update (tutorial_prompt_completed) on public.profiles to authenticated;
