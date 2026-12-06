-- 0018 -- private, student-authored flashcards
create table if not exists public.user_flashcards (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  module_id        uuid references public.modules (id) on delete set null,
  card_type        text not null default 'basic'
                   check (card_type in ('basic', 'multiple_choice', 'fill_blank')),
  front            text not null check (char_length(front) between 1 and 500),
  back             text not null check (char_length(back) between 1 and 1000),
  choices          text[] not null default '{}',
  explanation      text check (explanation is null or char_length(explanation) <= 1000),
  box              smallint check (box is null or box between 1 and 5),
  next_review_at   timestamptz,
  last_reviewed_at timestamptz,
  review_count     int not null default 0 check (review_count >= 0),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint user_flashcards_choices_shape check (
    (card_type = 'multiple_choice' and cardinality(choices) between 2 and 6)
    or (card_type <> 'multiple_choice' and cardinality(choices) = 0)
  ),
  constraint user_flashcards_schedule_shape check (
    (box is null and next_review_at is null)
    or (box is not null and next_review_at is not null)
  )
);

create index if not exists user_flashcards_owner_module_idx
  on public.user_flashcards (user_id, module_id, created_at desc);
create index if not exists user_flashcards_due_idx
  on public.user_flashcards (user_id, next_review_at)
  where next_review_at is not null;

create or replace trigger user_flashcards_updated_at
  before update on public.user_flashcards
  for each row execute function public.set_updated_at();

alter table public.user_flashcards enable row level security;
revoke all on public.user_flashcards from anon, public;
grant select, insert, update, delete on public.user_flashcards to authenticated;
grant all on public.user_flashcards to service_role;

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
