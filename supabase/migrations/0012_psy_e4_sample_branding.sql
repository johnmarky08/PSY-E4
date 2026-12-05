-- Align the starter module's displayed author with the PSY E4 product branding.
update public.module_authors
set name = 'PSY E4 Team'
where module_id = '00000000-0000-4000-8000-000000001000'
  and name = 'PsychQuest Team';
