-- Project renamed PsychQuest -> PSY E4: reserve the new name's username forms
-- (usernames allow only [a-z0-9_.]). "psychquest" stays reserved.
-- Keep in sync with RESERVED_USERNAMES in src/lib/server/auth-helpers.ts.
create or replace function public.is_reserved_username(u text)
returns boolean language sql immutable set search_path = '' as $$
  select lower(u) = any (array['admin','administrator','root','support','help','psychquest',
                               'psye4','psy_e4','psy.e4',
                               'moderator','mod','system','staff','teacher']);
$$;
