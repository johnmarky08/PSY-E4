-- 0004 -- terms, questions, flashcards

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
