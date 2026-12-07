-- 0010 -- save_module_content, duplicate_module
-- Both are SECURITY INVOKER: they run as the calling admin, so RLS still applies,
-- and they raise unless is_admin(). Each call is one transaction.

create or replace function public.save_module_content(
  p_module_id           uuid,
  p_expected_updated_at timestamptz,
  p_meta                jsonb,
  p_sections            jsonb,
  p_terms               jsonb
)
returns timestamptz language plpgsql security invoker set search_path = public, extensions as $$
declare
  m        modules%rowtype;
  uid      uuid := auth.uid();
  sec_ids  uuid[];
  norms    text[];
  t        jsonb;
  tag_id   uuid;
  tag_ids  uuid[] := '{}';
  new_ts   timestamptz;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;

  select * into m from modules where id = p_module_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if m.deleted_at is not null then raise exception 'MODULE_TRASHED'; end if;
  if date_trunc('milliseconds', m.updated_at) <> date_trunc('milliseconds', p_expected_updated_at) then
    raise exception 'CONFLICT';
  end if;
  if m.editing_by is not null and m.editing_by <> uid
     and m.editing_heartbeat_at > now() - interval '2 minutes' then
    raise exception 'LOCKED';
  end if;

  -- ---- metadata --------------------------------------------------------------
  update modules set
    title        = p_meta ->> 'title',
    subtitle     = nullif(p_meta ->> 'subtitle', ''),
    subject_id   = nullif(p_meta ->> 'subject_id', '')::uuid,
    difficulty   = nullif(p_meta ->> 'difficulty', '')::difficulty_level,
    year_levels  = coalesce(array(select jsonb_array_elements_text(p_meta -> 'year_levels'))::smallint[], '{}'),
    exam_periods = coalesce(array(select jsonb_array_elements_text(p_meta -> 'exam_periods'))::exam_period[], '{}'),
    cover_path   = nullif(p_meta ->> 'cover_path', ''),
    footer       = case when jsonb_typeof(p_meta -> 'footer') = 'object' then p_meta -> 'footer' end,
    question_mix = coalesce(nullif(p_meta ->> 'question_mix', '')::question_mix, question_mix),
    updated_by   = uid,
    updated_at   = now()
  where id = p_module_id
  returning updated_at into new_ts;

  delete from module_authors where module_id = p_module_id;
  insert into module_authors (module_id, name, position)
  select p_module_id, a.name, a.ord - 1
  from jsonb_array_elements_text(coalesce(p_meta -> 'authors', '[]')) with ordinality as a(name, ord);

  for t in select * from jsonb_array_elements(coalesce(p_meta -> 'tags', '[]')) loop
    select id into tag_id from tags where slug = t ->> 'slug' or lower(name::text) = lower(t ->> 'name') limit 1;
    if tag_id is null then
      insert into tags (name, slug) values (t ->> 'name', t ->> 'slug') returning id into tag_id;
    end if;
    tag_ids := tag_ids || tag_id;
    tag_id := null;
  end loop;
  delete from module_tags where module_id = p_module_id;
  insert into module_tags (module_id, tag_id)
  select distinct p_module_id, x from unnest(tag_ids) as x;

  -- ---- sections ------------------------------------------------------------
  select coalesce(array_agg((s ->> 'id')::uuid), '{}') into sec_ids
  from jsonb_array_elements(p_sections) s;

  if exists (select 1 from sections where id = any (sec_ids) and module_id <> p_module_id) then
    raise exception 'INVALID_SECTION';
  end if;

  insert into sections (id, module_id, position, title, content, content_text, deleted_at)
  select x.id, p_module_id, x.position, nullif(x.title, ''), x.content, coalesce(x.content_text, ''), null
  from jsonb_to_recordset(p_sections) as x(id uuid, position int, title text, content jsonb, content_text text)
  on conflict (id) do update set
    position     = excluded.position,
    title        = excluded.title,
    content      = excluded.content,
    content_text = excluded.content_text,
    deleted_at   = null;

  update sections set deleted_at = now()
  where module_id = p_module_id and deleted_at is null and not (id = any (sec_ids));

  -- ---- key terms -------------------------------------------------------------
  if exists (select 1 from jsonb_array_elements(p_terms) x
             where not ((x ->> 'section_id')::uuid = any (sec_ids))) then
    raise exception 'INVALID_SECTION';
  end if;

  insert into key_terms as k (module_id, section_id, term, normalized, sentence, definition, source)
  select p_module_id, x.section_id, x.term, x.normalized, nullif(x.sentence, ''), nullif(x.definition, ''), x.source
  from jsonb_to_recordset(p_terms) as x(section_id uuid, term text, normalized text,
                                       sentence text, definition text, source term_source)
  on conflict (module_id, normalized) do update set
    term       = excluded.term,
    section_id = excluded.section_id,
    definition = coalesce(excluded.definition, k.definition),
    sentence   = case
                   when excluded.sentence is not null then excluded.sentence
                   when coalesce(excluded.definition, k.definition) is null then k.sentence
                   else null
                 end,
    source     = case
                   when (case excluded.source when 'glossary' then 3 when 'bold' then 2 else 1 end)
                     >= (case k.source when 'glossary' then 3 when 'bold' then 2 else 1 end)
                   then excluded.source else k.source
                 end;

  select coalesce(array_agg(x ->> 'normalized'), '{}') into norms from jsonb_array_elements(p_terms) x;
  delete from key_terms
  where module_id = p_module_id and source = 'bold' and not (normalized = any (norms));

  return new_ts;
end $$;

revoke execute on function public.save_module_content(uuid, timestamptz, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_module_content(uuid, timestamptz, jsonb, jsonb, jsonb) to authenticated;

-- Duplicate a module. The server action copies Storage files to the new
-- {module_id}/ prefix first and passes the rewritten sections + cover path.
-- p_section_map: [{"old":"<uuid>","new":"<uuid>"}, ...]
create or replace function public.duplicate_module(
  p_source_id   uuid,
  p_new_id      uuid,
  p_slug        text,
  p_title       text,
  p_cover_path  text,
  p_sections    jsonb,
  p_section_map jsonb
)
returns uuid language plpgsql security invoker set search_path = public, extensions as $$
declare
  src     modules%rowtype;
  uid     uuid := auth.uid();
  old_pfx text := p_source_id::text || '/';
  new_pfx text := p_new_id::text || '/';
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into src from modules where id = p_source_id;
  if not found then raise exception 'NOT_FOUND'; end if;

  insert into modules (id, slug, title, subtitle, subject_id, difficulty, year_levels, exam_periods,
                       cover_path, footer, status, question_mix, created_by, updated_by)
  values (p_new_id, p_slug, p_title, src.subtitle, src.subject_id, src.difficulty, src.year_levels,
          src.exam_periods, p_cover_path, src.footer, 'draft', src.question_mix, uid, uid);

  insert into module_authors (module_id, name, position)
  select p_new_id, name, position from module_authors where module_id = p_source_id;
  insert into module_tags (module_id, tag_id)
  select p_new_id, tag_id from module_tags where module_id = p_source_id;

  insert into sections (id, module_id, position, title, content, content_text)
  select x.id, p_new_id, x.position, nullif(x.title, ''), x.content, coalesce(x.content_text, '')
  from jsonb_to_recordset(p_sections) as x(id uuid, position int, title text, content jsonb, content_text text);

  with map as (
    select (e ->> 'old')::uuid as old_id, (e ->> 'new')::uuid as new_id
    from jsonb_array_elements(p_section_map) e
  )
  insert into key_terms (module_id, section_id, term, normalized, sentence, definition, source,
                         is_enabled, hidden_types, accepted_answers)
  select p_new_id, map.new_id, k.term, k.normalized, k.sentence, k.definition, k.source,
         k.is_enabled, k.hidden_types, k.accepted_answers
  from key_terms k join map on map.old_id = k.section_id
  where k.module_id = p_source_id;

  with map as (
    select (e ->> 'old')::uuid as old_id, (e ->> 'new')::uuid as new_id
    from jsonb_array_elements(p_section_map) e
  )
  insert into manual_questions (module_id, section_id, type, prompt, prompt_image_path, choices,
                                correct_choice_id, answer, accepted_answers, is_true, explanation,
                                position, is_hidden, created_by)
  select p_new_id, map.new_id, q.type, q.prompt,
         case when q.prompt_image_path like old_pfx || '%'
              then new_pfx || substr(q.prompt_image_path, char_length(old_pfx) + 1) end,
         q.choices, q.correct_choice_id, q.answer, q.accepted_answers, q.is_true, q.explanation,
         q.position, q.is_hidden, uid
  from manual_questions q left join map on map.old_id = q.section_id
  where q.module_id = p_source_id;

  insert into manual_flashcards (module_id, front, back, front_image_path, back_image_path, position, created_by)
  select p_new_id, f.front, f.back,
         case when f.front_image_path like old_pfx || '%'
              then new_pfx || substr(f.front_image_path, char_length(old_pfx) + 1) end,
         case when f.back_image_path like old_pfx || '%'
              then new_pfx || substr(f.back_image_path, char_length(old_pfx) + 1) end,
         f.position, uid
  from manual_flashcards f where f.module_id = p_source_id;

  return p_new_id;
end $$;

revoke execute on function public.duplicate_module(uuid, uuid, text, text, text, jsonb, jsonb) from public, anon;
grant execute on function public.duplicate_module(uuid, uuid, text, text, text, jsonb, jsonb) to authenticated;
