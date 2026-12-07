-- 0004 -- terms, questions, flashcards (editor and student-authored)

create table if not exists public.key_terms (
  id               uuid primary key default gen_random_uuid(),
  module_id        uuid not null references public.modules (id) on delete cascade,
  section_id       uuid not null references public.sections (id) on delete cascade,
  term             text not null check (char_length(term) between 1 and 120),
  normalized       text not null check (char_length(normalized) between 1 and 120),
  sentence         text check (char_length(sentence) <= 600),
  definition       text check (char_length(definition) <= 600),
  source           public.term_source not null,
  is_enabled       boolean not null default true,
  hidden_types     public.question_type[] not null default '{}',
  accepted_answers text[] not null default '{}' check (cardinality(accepted_answers) <= 20),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (module_id, normalized),
  check (sentence is not null or definition is not null)
);

create index if not exists key_terms_section_idx on public.key_terms (section_id);
-- Key terms of a module that are enabled (reader, flashcards, quiz builder).
create index if not exists key_terms_module_enabled_idx on public.key_terms (module_id) where is_enabled;

create or replace trigger key_terms_updated_at before update on public.key_terms
  for each row execute function public.set_updated_at();

create table if not exists public.manual_questions (
  id                uuid primary key default gen_random_uuid(),
  module_id         uuid not null references public.modules (id) on delete cascade,
  section_id        uuid references public.sections (id) on delete set null,
  type              public.question_type not null,
  prompt            text not null check (char_length(prompt) between 1 and 1000),
  prompt_image_path text check (prompt_image_path is null or char_length(prompt_image_path) <= 200),
  choices           jsonb,             -- [{"id":"a","text":"..."}, ...]
  correct_choice_id text,
  answer            text check (char_length(answer) <= 200),   -- identification
  accepted_answers  text[] not null default '{}' check (cardinality(accepted_answers) <= 20),
  is_true           boolean,           -- true/false
  explanation       text check (char_length(explanation) <= 1000),
  position          int not null default 0,
  is_hidden         boolean not null default false,
  created_by        uuid references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint manual_questions_shape check (
       (type = 'multiple_choice' and choices is not null
          and jsonb_typeof(choices) = 'array'
          and jsonb_array_length(choices) between 2 and 6 and correct_choice_id is not null)
    or (type = 'identification' and answer is not null)
    or (type = 'true_false'     and is_true is not null)
  )
);

create index if not exists manual_questions_module_idx on public.manual_questions (module_id, position);

create or replace trigger manual_questions_updated_at before update on public.manual_questions
  for each row execute function public.set_updated_at();

create table if not exists public.manual_flashcards (
  id               uuid primary key default gen_random_uuid(),
  module_id        uuid not null references public.modules (id) on delete cascade,
  front            text not null check (char_length(front) between 1 and 500),
  back             text not null check (char_length(back) between 1 and 1000),
  front_image_path text check (front_image_path is null or char_length(front_image_path) <= 200),
  back_image_path  text check (back_image_path is null or char_length(back_image_path) <= 200),
  position         int not null default 0,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists manual_flashcards_module_idx on public.manual_flashcards (module_id, position);

create or replace trigger manual_flashcards_updated_at before update on public.manual_flashcards
  for each row execute function public.set_updated_at();

-- Private, student-authored flashcards (RLS: owner only; see 0006).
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
