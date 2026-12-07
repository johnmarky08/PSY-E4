-- 0005 -- challenges, attempts, progress

create table if not exists public.challenges (
  id                 uuid primary key default gen_random_uuid(),
  title              text not null check (char_length(title) between 1 and 120),
  description        text check (char_length(description) <= 500),
  question_types     public.question_type[] not null check (cardinality(question_types) >= 1),
  question_count     int not null check (question_count between 5 and 100),
  time_limit_seconds int not null check (time_limit_seconds between 60 and 3600),
  is_active          boolean not null default true,
  starts_at          timestamptz not null default now(),
  ends_at            timestamptz,
  created_by         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create or replace trigger challenges_updated_at before update on public.challenges
  for each row execute function public.set_updated_at();

create table if not exists public.challenge_modules (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  module_id    uuid not null references public.modules (id) on delete cascade,
  primary key (challenge_id, module_id)
);
create index if not exists challenge_modules_module_idx on public.challenge_modules (module_id);

create table if not exists public.quiz_attempts (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  mode               public.attempt_mode not null,
  challenge_id       uuid references public.challenges (id) on delete cascade,
  module_ids         uuid[] not null,
  question_types     public.question_type[] not null,
  question_count     int not null check (question_count between 1 and 100),
  time_limit_seconds int,
  status             public.attempt_status not null default 'in_progress',
  started_at         timestamptz not null default now(),
  last_activity_at   timestamptz not null default now(),
  finished_at        timestamptz,
  duration_ms        int,
  correct_count      int not null default 0,
  score              int not null default 0,
  week_start         date,
  counts_for_weekly  boolean not null default false,
  check (mode <> 'challenge' or (challenge_id is not null and time_limit_seconds is not null))
);

create index if not exists quiz_attempts_user_idx      on public.quiz_attempts (user_id, started_at desc);
create index if not exists quiz_attempts_inprog_idx    on public.quiz_attempts (user_id) where status = 'in_progress';
create index if not exists quiz_attempts_challenge_idx on public.quiz_attempts (challenge_id, score desc)
  where status = 'finished';
create unique index if not exists quiz_attempts_weekly_once on public.quiz_attempts (user_id, challenge_id, week_start)
  where counts_for_weekly;
-- Overdue challenge runs (finalize_stale_attempts).
create index if not exists quiz_attempts_overdue_idx on public.quiz_attempts (started_at)
  where status = 'in_progress' and mode = 'challenge';
-- Weekly leaderboard (dashboard, challenge page): finished challenge attempts of one week.
create index if not exists quiz_attempts_weekly_board_idx on public.quiz_attempts (week_start, challenge_id)
  where mode = 'challenge' and status = 'finished' and counts_for_weekly;
-- Attempt history per user and mode (practice / challenge lists).
create index if not exists quiz_attempts_user_mode_idx on public.quiz_attempts (user_id, mode, started_at desc);

create table if not exists public.quiz_attempt_items (
  id                 uuid primary key default gen_random_uuid(),
  attempt_id         uuid not null references public.quiz_attempts (id) on delete cascade,
  position           int not null,
  type               public.question_type not null,
  key_term_id        uuid references public.key_terms (id)        on delete set null,
  manual_question_id uuid references public.manual_questions (id) on delete set null,
  section_id         uuid references public.sections (id)         on delete set null,
  prompt             text not null,
  prompt_image_path  text,
  choices            jsonb,
  correct_answer     text not null, -- MC: choice id, T/F: 'true'|'false', ID: the term
  accepted_answers   text[] not null default '{}',
  explanation        text,
  given_answer       text check (char_length(given_answer) <= 300),
  is_correct         boolean,
  answered_at        timestamptz,
  time_ms            int,
  unique (attempt_id, position)
);

create index if not exists quiz_attempt_items_term_idx on public.quiz_attempt_items (key_term_id)
  where key_term_id is not null;
create index if not exists quiz_attempt_items_manual_idx on public.quiz_attempt_items (manual_question_id)
  where manual_question_id is not null;

create table if not exists public.flashcard_progress (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles (id) on delete cascade,
  key_term_id         uuid references public.key_terms (id)         on delete cascade,
  manual_flashcard_id uuid references public.manual_flashcards (id) on delete cascade,
  box                 smallint not null default 1 check (box between 1 and 5),
  next_review_at      timestamptz not null default now(),
  last_reviewed_at    timestamptz,
  review_count        int not null default 0,
  check (num_nonnulls(key_term_id, manual_flashcard_id) = 1)
);

create unique index if not exists flashcard_progress_term_uq on public.flashcard_progress (user_id, key_term_id)
  where key_term_id is not null;
create unique index if not exists flashcard_progress_manual_uq on public.flashcard_progress (user_id, manual_flashcard_id)
  where manual_flashcard_id is not null;
create index if not exists flashcard_progress_due_idx on public.flashcard_progress (user_id, next_review_at);

create table if not exists public.reading_progress (
  user_id         uuid not null references public.profiles (id) on delete cascade,
  module_id       uuid not null references public.modules (id) on delete cascade,
  last_section_id uuid references public.sections (id) on delete set null,
  percent         smallint not null default 0 check (percent between 0 and 100),
  completed_at    timestamptz,
  updated_at      timestamptz not null default now(),
  primary key (user_id, module_id)
);

create or replace trigger reading_progress_updated_at before update on public.reading_progress
  for each row execute function public.set_updated_at();
