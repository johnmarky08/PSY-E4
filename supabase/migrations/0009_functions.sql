-- 0009 -- functions

-- Leaderboard: per challenge (p_challenge_id) or overall (null); all-time best or weekly first attempt.
-- `name` follows the leaderboard_show_real_names setting; `username` is always returned so the
-- board can show "Display Name" with "@username" under it. Guests may view boards: the anon
-- role can't call this, the server reads it with the service role (auth.uid() is null).
create or replace function public.get_leaderboard(
  p_challenge_id uuid default null,
  p_period       text default 'all', -- 'all' | 'weekly'
  p_limit        int  default 50
)
returns table (rank bigint, user_id uuid, name text, username text, avatar_url text,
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
         p.username::text,
         p.avatar_url, r.score, r.duration_ms, r.user_id = auth.uid()
  from ranked r
  join profiles p on p.id = r.user_id
  cross join params
  -- Active users, or the server (service role: auth.uid() is null) showing guests the board.
  where (public.is_active_user() or auth.uid() is null)
    and (r.rnk <= params.lim or r.user_id = auth.uid())
  order by r.rnk;
$$;

-- Per-module leaderboard. Only points earned on that module's questions count: 100 per
-- correct answer plus the attempt's time bonus share (same formula as finalize_attempt), from
-- any challenge run that included the module. Each student's best run ranks; ties break on
-- time spent on that module's questions.
create or replace function public.get_module_leaderboard(
  p_module_id uuid,
  p_limit     int default 50
)
returns table (rank bigint, user_id uuid, name text, username text, avatar_url text,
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
         p.username::text,
         p.avatar_url, r.score, least(r.module_ms, 2147483647)::int, r.user_id = auth.uid()
  from ranked r
  join profiles p on p.id = r.user_id
  cross join params
  -- Active users, or the server (service role: auth.uid() is null) showing guests the board.
  where (public.is_active_user() or auth.uid() is null)
    and (r.rnk <= params.lim or r.user_id = auth.uid())
  order by r.rnk;
$$;

-- Weak spots for the current user: last answer wrong, or >= 2 wrong in the last 5.
create or replace function public.get_weak_items(p_module_ids uuid[] default null)
returns table (key_term_id uuid, manual_question_id uuid, misses int)
language sql stable security definer set search_path = public as $$
  with answered as (
    select i.key_term_id, i.manual_question_id, i.is_correct,
           row_number() over (
             partition by coalesce(i.key_term_id, i.manual_question_id)
             order by coalesce(i.answered_at, a.finished_at) desc) as rn
    from quiz_attempt_items i
    join quiz_attempts a on a.id = i.attempt_id
    where a.user_id = auth.uid() and a.status = 'finished'
      and public.is_active_user()
      and i.is_correct is not null
      and (i.key_term_id is not null or i.manual_question_id is not null)
  )
  select l.key_term_id, l.manual_question_id,
         count(*) filter (where not l.is_correct)::int as misses
  from answered l
  left join key_terms k        on k.id = l.key_term_id
  left join manual_questions m on m.id = l.manual_question_id
  where l.rn <= 5
    and (p_module_ids is null or coalesce(k.module_id, m.module_id) = any (p_module_ids))
  group by l.key_term_id, l.manual_question_id
  having count(*) filter (where not l.is_correct) >= 2
      or bool_or(l.rn = 1 and not l.is_correct)
  order by misses desc
  limit 500;
$$;

-- Admin report: most-missed key terms in a module.
create or replace function public.get_most_missed_terms(p_module_id uuid, p_days int default 90)
returns table (key_term_id uuid, term text, answers int, misses int, miss_rate numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return query
    select k.id, k.term, count(*)::int,
           count(*) filter (where not i.is_correct)::int,
           round(count(*) filter (where not i.is_correct)::numeric / count(*), 3)
    from quiz_attempt_items i
    join quiz_attempts a on a.id = i.attempt_id
    join key_terms k     on k.id = i.key_term_id
    where k.module_id = p_module_id and a.status = 'finished'
      and i.is_correct is not null
      and a.finished_at > now() - make_interval(days => least(greatest(coalesce(p_days, 90), 1), 3650))
    group by k.id, k.term
    having count(*) >= 5
    order by 5 desc, 4 desc
    limit 20;
end $$;

-- Search across published modules and sections. Security invoker, so RLS applies too; admin
-- RLS allows reading drafts, so the function applies the student visibility rules itself.
create or replace function public.search_content(q text, p_limit int default 20)
returns table (module_id uuid, slug text, module_title text, section_id uuid,
               section_title text, snippet text, rank real)
language sql stable security invoker set search_path = public as $$
  with query as (select websearch_to_tsquery('english', left(coalesce(q, ''), 200)) as tsq)
  select m.id, m.slug, m.title, s.id, s.title,
         ts_headline('english', s.content_text, query.tsq,
                     'MaxWords=30, MinWords=10, StartSel=<mark>, StopSel=</mark>'),
         ts_rank(m.search || s.search, query.tsq)
  from sections s
  join modules m on m.id = s.module_id
  cross join query
  where s.deleted_at is null
    and m.deleted_at is null
    and m.status = 'published'
    and (m.search || s.search) @@ query.tsq
  order by 7 desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

revoke execute on function public.get_leaderboard(uuid, text, int),
  public.get_module_leaderboard(uuid, int),
  public.get_weak_items(uuid[]), public.get_most_missed_terms(uuid, int),
  public.search_content(text, int) from anon, public;
grant execute on function public.get_leaderboard(uuid, text, int),
  public.get_module_leaderboard(uuid, int),
  public.get_weak_items(uuid[]), public.get_most_missed_terms(uuid, int),
  public.search_content(text, int) to authenticated;
-- The server (service role) reads the boards for guests.
grant execute on function public.get_leaderboard(uuid, text, int),
  public.get_module_leaderboard(uuid, int) to service_role;
-- Guests may search the published library (the function filters to published content).
grant execute on function public.search_content(text, int) to anon;

-- ---------------------------------------------------------------------------
-- Quiz engine write functions (service role only). Each runs in one
-- transaction and locks the attempt row, so answers, finishing and stale
-- finalization can never interleave.
-- ---------------------------------------------------------------------------

create or replace function public.create_attempt(p_attempt jsonb, p_items jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  new_id uuid;
begin
  insert into quiz_attempts (user_id, mode, challenge_id, module_ids, question_types,
                             question_count, time_limit_seconds)
  values ((p_attempt ->> 'user_id')::uuid,
          (p_attempt ->> 'mode')::attempt_mode,
          nullif(p_attempt ->> 'challenge_id', '')::uuid,
          array(select jsonb_array_elements_text(p_attempt -> 'module_ids'))::uuid[],
          array(select jsonb_array_elements_text(p_attempt -> 'question_types'))::question_type[],
          (p_attempt ->> 'question_count')::int,
          nullif(p_attempt ->> 'time_limit_seconds', '')::int)
  returning id into new_id;

  insert into quiz_attempt_items (attempt_id, position, type, key_term_id, manual_question_id,
                                  section_id, prompt, prompt_image_path, choices, correct_answer,
                                  accepted_answers, explanation)
  select new_id, x.position, x.type, x.key_term_id, x.manual_question_id, x.section_id,
         x.prompt, x.prompt_image_path, x.choices, x.correct_answer,
         coalesce(x.accepted_answers, '{}'), x.explanation
  from jsonb_to_recordset(p_items) as x(
    position int, type question_type, key_term_id uuid, manual_question_id uuid,
    section_id uuid, prompt text, prompt_image_path text, choices jsonb,
    correct_answer text, accepted_answers text[], explanation text);

  return new_id;
end $$;

-- Returns 'OK' | 'NOT_FOUND' | 'NOT_IN_PROGRESS' | 'TIME_UP' | 'ALREADY_ANSWERED'
create or replace function public.record_answer(
  p_attempt_id uuid, p_item_id uuid, p_user_id uuid, p_answer text, p_is_correct boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  a    quiz_attempts%rowtype;
  prev timestamptz;
begin
  select * into a from quiz_attempts where id = p_attempt_id and user_id = p_user_id for update;
  if not found then return 'NOT_FOUND'; end if;
  if a.status <> 'in_progress' then return 'NOT_IN_PROGRESS'; end if;
  if a.mode = 'challenge'
     and now() > a.started_at + make_interval(secs => a.time_limit_seconds + 5) then
    return 'TIME_UP';
  end if;

  select greatest(a.started_at, coalesce(max(answered_at), a.started_at)) into prev
  from quiz_attempt_items where attempt_id = p_attempt_id;

  update quiz_attempt_items
     set given_answer = left(p_answer, 300),
         is_correct   = p_is_correct,
         answered_at  = now(),
         time_ms      = least(extract(epoch from (now() - prev)) * 1000, 2147483647)::int
   where id = p_item_id and attempt_id = p_attempt_id and is_correct is null;
  if not found then return 'ALREADY_ANSWERED'; end if;

  update quiz_attempts set last_activity_at = now() where id = p_attempt_id;
  return 'OK';
end $$;

create or replace function public.finalize_attempt(p_attempt_id uuid)
returns quiz_attempts language plpgsql security definer set search_path = public as $$
declare
  a         quiz_attempts%rowtype;
  correct   int;
  dur_ms    bigint;
  limit_ms  bigint;
  remaining bigint;
  v_score   int;
  wk        date;
begin
  select * into a from quiz_attempts where id = p_attempt_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if a.status <> 'in_progress' then return a; end if;

  update quiz_attempt_items set is_correct = false
   where attempt_id = p_attempt_id and is_correct is null;
  select count(*) filter (where is_correct) into correct
  from quiz_attempt_items where attempt_id = p_attempt_id;

  dur_ms := least(extract(epoch from (now() - a.started_at)) * 1000, 2147483647)::bigint;

  if a.mode = 'challenge' then
    limit_ms  := a.time_limit_seconds::bigint * 1000;
    dur_ms    := least(dur_ms, limit_ms);
    remaining := greatest(0, limit_ms - dur_ms);
    v_score   := correct * 100 + round(correct * 50 * remaining::numeric / limit_ms)::int;
    wk        := date_trunc('week', now() at time zone 'Asia/Manila')::date;

    begin
      update quiz_attempts
         set status = 'finished', finished_at = now(), duration_ms = dur_ms,
             correct_count = correct, score = v_score, week_start = wk,
             counts_for_weekly = not exists (
               select 1 from quiz_attempts o
               where o.user_id = a.user_id and o.challenge_id = a.challenge_id
                 and o.week_start = wk and o.counts_for_weekly and o.id <> a.id)
       where id = p_attempt_id
       returning * into a;
    exception when unique_violation then
      update quiz_attempts
         set status = 'finished', finished_at = now(), duration_ms = dur_ms,
             correct_count = correct, score = v_score, week_start = wk,
             counts_for_weekly = false
       where id = p_attempt_id
       returning * into a;
    end;
  else
    update quiz_attempts
       set status = 'finished', finished_at = now(), duration_ms = dur_ms,
           correct_count = correct, score = correct * 100
     where id = p_attempt_id
     returning * into a;
  end if;
  return a;
end $$;

-- Finish overdue challenge attempts and expire abandoned practice attempts.
-- p_user_id null = every user (used on leaderboard loads).
create or replace function public.finalize_stale_attempts(p_user_id uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select id from quiz_attempts
    where status = 'in_progress' and mode = 'challenge'
      and (p_user_id is null or user_id = p_user_id)
      and now() > started_at + make_interval(secs => time_limit_seconds + 5)
    limit 500
  loop
    perform public.finalize_attempt(r.id);
    n := n + 1;
  end loop;

  update quiz_attempts
     set status = 'expired', finished_at = now()
   where status = 'in_progress' and mode <> 'challenge'
     and (p_user_id is null or user_id = p_user_id)
     and last_activity_at < now() - interval '24 hours';
  return n;
end $$;

revoke execute on function public.create_attempt(jsonb, jsonb),
  public.record_answer(uuid, uuid, uuid, text, boolean),
  public.finalize_attempt(uuid), public.finalize_stale_attempts(uuid)
  from public, anon, authenticated;
grant execute on function public.create_attempt(jsonb, jsonb),
  public.record_answer(uuid, uuid, uuid, text, boolean),
  public.finalize_attempt(uuid), public.finalize_stale_attempts(uuid)
  to service_role;

-- Keep-alive target for the GitHub Actions cron (anon key). Returns a constant only.
create or replace function public.ping()
returns int language sql stable set search_path = '' as $$ select 1 $$;
revoke execute on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
