-- Keep student-facing full-text search aligned with the published library.
-- Admin RLS intentionally allows reading drafts, so the search function must
-- apply the student visibility rules itself rather than relying on RLS alone.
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
