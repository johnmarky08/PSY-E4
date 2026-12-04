-- seed.sql -- starter labels and one sample module (safe to re-run).
--
-- FIRST ADMIN: sign up normally in the app, then run this in the SQL editor
-- (Dashboard -> SQL Editor), replacing the username:
--
--   update public.profiles set role = 'admin' where username = 'your_username';
--
-- Category/subject list is a placeholder until the team decides the final list.

insert into public.categories (id, name, slug, position) values
  ('00000000-0000-4000-8000-000000000001', 'General Psychology',       'general-psychology',       1),
  ('00000000-0000-4000-8000-000000000002', 'Developmental Psychology', 'developmental-psychology', 2),
  ('00000000-0000-4000-8000-000000000003', 'Abnormal Psychology',      'abnormal-psychology',      3)
on conflict do nothing;

insert into public.subjects (id, category_id, name, slug, position) values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000001', 'Learning',            'learning',            1),
  ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000001', 'Memory',              'memory',              2),
  ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000002', 'Lifespan Development', 'lifespan-development', 1),
  ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000003', 'Psychopathology',     'psychopathology',     1)
on conflict do nothing;

insert into public.tags (id, name, slug) values
  ('00000000-0000-4000-8000-000000000201', 'behaviorism', 'behaviorism'),
  ('00000000-0000-4000-8000-000000000202', 'conditioning', 'conditioning')
on conflict do nothing;

-- Sample published module with two sections.
insert into public.modules (id, slug, title, subtitle, subject_id, difficulty, year_levels, exam_periods, status)
values ('00000000-0000-4000-8000-000000001000', 'intro-to-conditioning', 'Introduction to Conditioning',
        'Classical and operant learning', '00000000-0000-4000-8000-000000000101',
        'beginner', '{1,2}', '{prelims}', 'published')
on conflict do nothing;

insert into public.module_authors (module_id, name, position) values
  ('00000000-0000-4000-8000-000000001000', 'PsychQuest Team', 0)
on conflict do nothing;

insert into public.module_tags (module_id, tag_id) values
  ('00000000-0000-4000-8000-000000001000', '00000000-0000-4000-8000-000000000201'),
  ('00000000-0000-4000-8000-000000001000', '00000000-0000-4000-8000-000000000202')
on conflict do nothing;

insert into public.sections (id, module_id, position, title, content, content_text) values
(
  '00000000-0000-4000-8000-000000001001', '00000000-0000-4000-8000-000000001000', 0, 'Classical Conditioning',
  '{"type":"doc","content":[
     {"type":"heading","attrs":{"level":1,"sectionId":"00000000-0000-4000-8000-000000001001"},"content":[{"type":"text","text":"Classical Conditioning"}]},
     {"type":"paragraph","content":[
       {"type":"text","marks":[{"type":"bold"}],"text":"Classical conditioning"},
       {"type":"text","text":" is a type of learning in which a neutral stimulus comes to trigger a response after being paired with a stimulus that naturally brings about that response. Ivan Pavlov first described it while studying digestion in dogs."}]},
     {"type":"paragraph","content":[
       {"type":"text","text":"Before conditioning, food is an "},
       {"type":"text","marks":[{"type":"bold"}],"text":"unconditioned stimulus"},
       {"type":"text","text":" that produces salivation without any learning. After repeated pairings, the bell becomes a "},
       {"type":"text","marks":[{"type":"bold"}],"text":"conditioned stimulus"},
       {"type":"text","text":" that triggers salivation on its own."}]},
     {"type":"paragraph","content":[
       {"type":"text","text":"When the bell is presented repeatedly without food, the response gradually weakens, a process called "},
       {"type":"text","marks":[{"type":"bold"}],"text":"extinction"},
       {"type":"text","text":"."}]}
  ]}',
  E'Classical conditioning is a type of learning in which a neutral stimulus comes to trigger a response after being paired with a stimulus that naturally brings about that response. Ivan Pavlov first described it while studying digestion in dogs.\nBefore conditioning, food is an unconditioned stimulus that produces salivation without any learning. After repeated pairings, the bell becomes a conditioned stimulus that triggers salivation on its own.\nWhen the bell is presented repeatedly without food, the response gradually weakens, a process called extinction.'
),
(
  '00000000-0000-4000-8000-000000001002', '00000000-0000-4000-8000-000000001000', 1, 'Operant Conditioning',
  '{"type":"doc","content":[
     {"type":"heading","attrs":{"level":1,"sectionId":"00000000-0000-4000-8000-000000001002"},"content":[{"type":"text","text":"Operant Conditioning"}]},
     {"type":"paragraph","content":[
       {"type":"text","marks":[{"type":"bold"}],"text":"Operant conditioning"},
       {"type":"text","text":" is learning in which behavior is shaped by its consequences. B. F. Skinner studied it using animals in controlled boxes."}]},
     {"type":"paragraph","content":[
       {"type":"text","text":"Adding a pleasant stimulus to increase a behavior is "},
       {"type":"text","marks":[{"type":"bold"}],"text":"positive reinforcement"},
       {"type":"text","text":", while removing an unpleasant stimulus to increase a behavior is "},
       {"type":"text","marks":[{"type":"bold"}],"text":"negative reinforcement"},
       {"type":"text","text":"."}]},
     {"type":"paragraph","content":[
       {"type":"text","text":"Any consequence that decreases the likelihood of a behavior is called "},
       {"type":"text","marks":[{"type":"bold"}],"text":"punishment"},
       {"type":"text","text":"."}]}
  ]}',
  E'Operant conditioning is learning in which behavior is shaped by its consequences. B. F. Skinner studied it using animals in controlled boxes.\nAdding a pleasant stimulus to increase a behavior is positive reinforcement, while removing an unpleasant stimulus to increase a behavior is negative reinforcement.\nAny consequence that decreases the likelihood of a behavior is called punishment.'
)
on conflict do nothing;

insert into public.key_terms (module_id, section_id, term, normalized, sentence, source) values
  ('00000000-0000-4000-8000-000000001000', '00000000-0000-4000-8000-000000001001', 'Classical conditioning', 'classical conditioning',
   'Classical conditioning is a type of learning in which a neutral stimulus comes to trigger a response after being paired with a stimulus that naturally brings about that response.', 'bold'),
  ('00000000-0000-4000-8000-000000001000', '00000000-0000-4000-8000-000000001001', 'unconditioned stimulus', 'unconditioned stimulus',
   'Before conditioning, food is an unconditioned stimulus that produces salivation without any learning.', 'bold'),
  ('00000000-0000-4000-8000-000000001000', '00000000-0000-4000-8000-000000001001', 'conditioned stimulus', 'conditioned stimulus',
   'After repeated pairings, the bell becomes a conditioned stimulus that triggers salivation on its own.', 'bold'),
  ('00000000-0000-4000-8000-000000001000', '00000000-0000-4000-8000-000000001001', 'extinction', 'extinction',
   'When the bell is presented repeatedly without food, the response gradually weakens, a process called extinction.', 'bold'),
  ('00000000-0000-4000-8000-000000001000', '00000000-0000-4000-8000-000000001002', 'Operant conditioning', 'operant conditioning',
   'Operant conditioning is learning in which behavior is shaped by its consequences.', 'bold'),
  ('00000000-0000-4000-8000-000000001000', '00000000-0000-4000-8000-000000001002', 'positive reinforcement', 'positive reinforcement',
   'Adding a pleasant stimulus to increase a behavior is positive reinforcement, while removing an unpleasant stimulus to increase a behavior is negative reinforcement.', 'bold'),
  ('00000000-0000-4000-8000-000000001000', '00000000-0000-4000-8000-000000001002', 'negative reinforcement', 'negative reinforcement',
   'Adding a pleasant stimulus to increase a behavior is positive reinforcement, while removing an unpleasant stimulus to increase a behavior is negative reinforcement.', 'bold'),
  ('00000000-0000-4000-8000-000000001000', '00000000-0000-4000-8000-000000001002', 'punishment', 'punishment',
   'Any consequence that decreases the likelihood of a behavior is called punishment.', 'bold')
on conflict do nothing;

insert into public.challenges (id, title, description, question_types, question_count, time_limit_seconds) values
  ('00000000-0000-4000-8000-000000002000', 'Conditioning Sprint', 'Sample challenge on the conditioning module.',
   '{multiple_choice,identification,true_false}', 5, 120)
on conflict do nothing;
insert into public.challenge_modules (challenge_id, module_id) values
  ('00000000-0000-4000-8000-000000002000', '00000000-0000-4000-8000-000000001000')
on conflict do nothing;
