-- Challenges are scoped by module instead of exam period (the course has no
-- prelims/midterms/finals). One "Timed Challenge" covers every published
-- module; students run it on all modules, a single module, or their own mix
-- (the attempt's module_ids record the scope they chose).

-- 1. Replace the three seeded exam-period reviews (no attempts were recorded).
delete from public.challenges
 where id in ('e4000000-0000-4000-8006-000000000001',
              'e4000000-0000-4000-8006-000000000002',
              'e4000000-0000-4000-8006-000000000003');

insert into public.challenges (id, title, description, question_types, question_count, time_limit_seconds)
values ('e4000000-0000-4000-8006-000000000004', 'Timed Challenge',
        'Race the clock on all modules, a single module, or your own mix.',
        '{multiple_choice,identification,true_false}', 20, 900)
on conflict (id) do nothing;

insert into public.challenge_modules (challenge_id, module_id)
select 'e4000000-0000-4000-8006-000000000004', m.id
  from public.modules m
 where m.status = 'published' and m.deleted_at is null
on conflict do nothing;

-- 2. Per-module leaderboard. Only points earned on that module's questions
-- count: 100 per correct answer plus the attempt's time bonus share
-- (same formula as finalize_attempt), from any challenge run that included
-- the module. Each student's best run ranks; ties break on time spent on
-- that module's questions.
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
  where public.is_active_user()
    and (r.rnk <= params.lim or r.user_id = auth.uid())
  order by r.rnk;
$$;

revoke execute on function public.get_module_leaderboard(uuid, int) from anon, public;
grant execute on function public.get_module_leaderboard(uuid, int) to authenticated;
