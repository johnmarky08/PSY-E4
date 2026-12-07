-- 0027 -- guest mode: visitors can read published content without an account
--
-- Signing in is optional. Guests (the anon role) can read what an active student can
-- read: published, non-trashed modules and their sections, key terms, editor
-- flashcards, labels, and running challenges. Their progress stays in the browser.
--
-- Guests never get: drafts or trashed content, manual questions (they hold answers),
-- key-term grading columns (accepted_answers / hidden_types), attempts, progress,
-- profiles, settings, or any write. Quizzes for guests are generated and graded by the
-- server (service role); answers never reach the browser before an item is answered.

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

-- full-text search is security invoker and filters to published content itself
grant execute on function public.search_content(text, int) to anon;

-- Leaderboards: guests may view them. They stay closed to the anon role; the server
-- reads them with the service role, which these versions now allow.
create or replace function public.get_leaderboard(
  p_challenge_id uuid default null,
  p_period       text default 'all', -- 'all' | 'weekly'
  p_limit        int  default 50
)
returns table (rank bigint, user_id uuid, name text, avatar_url text,
               score int, duration_ms int, is_me boolean)
language sql stable security definer set search_path = public as $$
  with params as (
    select least(greatest(coalesce(p_limit, 50), 1), 100) as lim,
           case when p_period = 'weekly' then 'weekly' else 'all' end as period
  ),
  base as (
    select a.user_id, a.challenge_id, a.score, a.duration_ms, a.finished_at
    from quiz_attempts a
    join challenges c on c.id = a.challenge_id
    cross join params
    where a.mode = 'challenge' and a.status = 'finished'
      and (p_challenge_id is null or a.challenge_id = p_challenge_id)
      and (p_challenge_id is not null or c.is_active)
      and (params.period <> 'weekly' or (a.counts_for_weekly and a.week_start =
             date_trunc('week', now() at time zone 'Asia/Manila')::date))
  ),
  best as (
    select distinct on (user_id, challenge_id) user_id, challenge_id, score, duration_ms
    from base
    order by user_id, challenge_id, score desc, duration_ms asc, finished_at asc
  ),
  totals as (
    select b.user_id, sum(b.score)::int as score, sum(b.duration_ms)::int as duration_ms
    from best b
    join profiles p on p.id = b.user_id and p.is_active
    group by b.user_id
  ),
  ranked as (
    select t.*, rank() over (order by t.score desc, t.duration_ms asc) as rnk
    from totals t
  )
  select r.rnk, r.user_id,
         case when coalesce((select value::boolean from app_settings
                             where key = 'leaderboard_show_real_names'), false)
              then p.display_name else p.username::text end,
         p.avatar_url, r.score, r.duration_ms, r.user_id = auth.uid()
  from ranked r
  join profiles p on p.id = r.user_id
  cross join params
  -- Active users, or the server (service role: auth.uid() is null) showing guests the board.
  where (public.is_active_user() or auth.uid() is null)
    and (r.rnk <= params.lim or r.user_id = auth.uid())
  order by r.rnk;
$$;


create or replace function public.get_module_leaderboard(
  p_module_id uuid,
  p_limit     int default 50
)
returns table (rank bigint, user_id uuid, name text, avatar_url text,
               score int, duration_ms int, is_me boolean)
language sql stable security definer set search_path = public as $$
  with params as (
    select least(greatest(coalesce(p_limit, 50), 1), 100) as lim
  ),
  per_attempt as (
    select a.id, a.user_id, a.finished_at,
           count(*) filter (where i.is_correct)            as correct,
           coalesce(sum(i.time_ms), 0)::bigint             as module_ms,
           a.time_limit_seconds::bigint * 1000             as limit_ms,
           least(coalesce(a.duration_ms, 0)::bigint,
                 a.time_limit_seconds::bigint * 1000)      as attempt_ms
    from quiz_attempts a
    join challenges c on c.id = a.challenge_id and c.is_active
    join quiz_attempt_items i on i.attempt_id = a.id
    left join key_terms k         on k.id  = i.key_term_id
    left join manual_questions mq on mq.id = i.manual_question_id
    left join sections s          on s.id  = i.section_id
    where a.mode = 'challenge' and a.status = 'finished'
      and a.module_ids @> array[p_module_id]
      and coalesce(k.module_id, mq.module_id, s.module_id) = p_module_id
    group by a.id
  ),
  scored as (
    select user_id, finished_at, module_ms,
           (correct * 100 + round(correct * 50 * greatest(0, limit_ms - attempt_ms)::numeric
                                  / nullif(limit_ms, 0)))::int as score
    from per_attempt
    where correct > 0
  ),
  best as (
    select distinct on (user_id) user_id, score, module_ms
    from scored
    order by user_id, score desc, module_ms asc, finished_at asc
  ),
  ranked as (
    select b.*, rank() over (order by b.score desc, b.module_ms asc) as rnk
    from best b
    join profiles p on p.id = b.user_id and p.is_active
  )
  select r.rnk, r.user_id,
         case when coalesce((select value::boolean from app_settings
                             where key = 'leaderboard_show_real_names'), false)
              then p.display_name else p.username::text end,
         p.avatar_url, r.score, least(r.module_ms, 2147483647)::int, r.user_id = auth.uid()
  from ranked r
  join profiles p on p.id = r.user_id
  cross join params
  -- Active users, or the server (service role: auth.uid() is null) showing guests the board.
  where (public.is_active_user() or auth.uid() is null)
    and (r.rnk <= params.lim or r.user_id = auth.uid())
  order by r.rnk;
$$;


revoke execute on function public.get_leaderboard(uuid, text, int), public.get_module_leaderboard(uuid, int)
  from anon, public;
grant execute on function public.get_leaderboard(uuid, text, int), public.get_module_leaderboard(uuid, int)
  to authenticated, service_role;
