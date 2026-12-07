// Database security regression test: applies every migration + seed to an
// in-memory Postgres (PGlite) with Supabase-like stubs (roles, auth.uid(),
// storage), then checks RLS, grants, triggers and the quiz functions.
// Run: npm run test:db   (no Docker or Supabase project needed)
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? ".";
const db = new PGlite({ extensions: { citext } });

const stubs = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
-- No default privileges: newer Supabase projects don't auto-grant table access to the API
-- roles, so the migrations must grant everything they need explicitly.
alter default privileges revoke execute on functions from public;
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant all on storage.objects to authenticated, service_role;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'),1)-1] $$;
grant execute on function storage.foldername(text) to authenticated;
`;

let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`); if (!cond) failures++; };
async function expectError(sql, params, pattern, msg) {
  try { await db.query(sql, params); ok(false, `${msg} (no error)`); }
  catch (e) { ok(pattern.test(e.message), `${msg} -> ${e.message.split("\n")[0]}`); }
}
async function as(role, uid) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  if (role) await db.exec(`set role ${role};`);
}

await db.exec(stubs);
const migDir = join(root, "supabase/migrations");
for (const f of readdirSync(migDir).sort()) {
  try {
    if (f === "0007_storage.sql") {
      await db.exec(`insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('module-originals', 'module-originals', true, 104857600, array['text/html'])`);
    }
    await db.exec(readFileSync(join(migDir, f), "utf8"));
    console.log(`migrated ${f}`);
  }
  catch (e) { console.error(`MIGRATION FAILED ${f}: ${e.message}`); process.exit(1); }
}
await db.exec(readFileSync(join(root, "supabase/seed.sql"), "utf8"));
console.log("seeded");
const seedCounts = await db.query(`select
  (select count(*)::int from public.modules where status = 'published' and year_levels = '{4}') as modules,
  (select count(*)::int from public.sections) as sections,
  (select count(*)::int from public.key_terms where source = 'glossary' and definition is not null) as glossary,
  (select count(*)::int from public.manual_questions) as questions,
  (select count(*)::int from public.manual_flashcards) as flashcards,
  (select count(*)::int from public.challenge_modules) as challenge_links,
  (select count(*)::int from public.modules where slug = 'intro-to-conditioning') as placeholder`);
const sc = seedCounts.rows[0];
ok(sc.modules === 10 && sc.placeholder === 0, `seed holds the 10 PSY E4 modules for 4th year and no placeholder (${sc.modules})`);
ok(sc.sections > 100 && sc.glossary > 100 && sc.questions >= 200 && sc.flashcards >= 80 && sc.challenge_links === 10,
  `seed modules carry sections, glossary, questions, flashcards and review challenges (${JSON.stringify(sc)})`);

// ---- users
const one = async (sql, p) => (await db.query(sql, p)).rows[0];
const student = (await one(`insert into auth.users (email, raw_user_meta_data) values ('stu@school.edu', '{"username":"Student1","display_name":"Stu"}') returning id`)).id;
const admin = (await one(`insert into auth.users (email, raw_user_meta_data) values ('adm@school.edu', '{"username":"boss","display_name":"Boss"}') returning id`)).id;
await db.query(`update public.profiles set role='admin' where id=$1`, [admin]);
await expectError(`insert into auth.users (email, raw_user_meta_data, raw_app_meta_data) values ('g.user@gmail.com', '{"full_name":"G User"}', '{"provider":"google"}')`, [], /PROVIDER_NOT_ALLOWED/, "OAuth providers cannot create accounts (email only)");
ok((await one(`select username from profiles where id=$1`, [student])).username === "student1", "username stored lowercase");
await expectError(`insert into auth.users (email, raw_user_meta_data) values ('x@a.com', '{"username":"admin"}')`, [], /USERNAME_TAKEN/, "reserved username rejected at signup");
await expectError(`insert into auth.users (email, raw_user_meta_data) values ('y@a.com', '{"username":"student1"}')`, [], /USERNAME_TAKEN/, "duplicate username rejected");
await db.exec(`update app_settings set value='["school.edu"]' where key='allowed_email_domains'`);
await expectError(`insert into auth.users (email, raw_user_meta_data) values ('z@gmail.com', '{"username":"outsider"}')`, [], /EMAIL_DOMAIN_NOT_ALLOWED/, "domain allow list blocks outside emails");
ok((await one(`select onboarded from profiles where id=$1`, [student])).onboarded === true, "new accounts are onboarded");
ok((await one(`select tutorial_prompt_completed from profiles where id=$1`, [student])).tutorial_prompt_completed === false,
  "new accounts start with the first-login tutorial pending");
await db.exec(`update app_settings set value='[]' where key='allowed_email_domains'`);

const draftSearchModuleId = "00000000-0000-4000-8000-00000000f105";
await db.query(
  `insert into modules (id, slug, title, status) values ($1, 'draft-search-marker', 'Draft Search Marker', 'draft')`,
  [draftSearchModuleId],
);
await db.query(
  `insert into sections (id, module_id, position, title, content_text)
   values ('00000000-0000-4000-8000-00000000f106', $1, 0, 'Draft content', 'draftvisibilitymarker')`,
  [draftSearchModuleId],
);

// ---- anon (guest mode, migration 0006: published content only, read-only)
await as("anon");
ok((await db.query(`select id from modules`)).rows.length === 10, "guest sees the 10 published modules (not drafts)");
ok((await db.query(`select id from modules where id=$1`, [draftSearchModuleId])).rows.length === 0, "guest cannot read draft modules");
ok((await db.query(`select id from sections where module_id=$1`, [draftSearchModuleId])).rows.length === 0, "guest cannot read draft sections");
ok((await db.query(`select id, term, definition from key_terms limit 1`)).rows.length === 1, "guest can read key-term reading columns");
await expectError(`select accepted_answers from key_terms limit 1`, [], /permission denied/, "guest cannot read key-term grading columns");
await expectError(`select id from manual_questions`, [], /permission denied/, "guest cannot read manual questions (answers)");
await expectError(`select id from quiz_attempts`, [], /permission denied/, "guest cannot read attempts");
await expectError(`select id from profiles`, [], /permission denied/, "guest cannot read profiles");
await expectError(`select key from app_settings`, [], /permission denied/, "guest cannot read settings");
await expectError(`select id from flashcard_progress`, [], /permission denied/, "guest cannot read progress");
await expectError(`insert into modules (slug, title) values ('guest-x','x')`, [], /permission denied/, "guest cannot create modules");
await expectError(`update modules set title='x'`, [], /permission denied/, "guest cannot edit modules");
ok(
  (await db.query(`select * from public.search_content('draftvisibilitymarker')`)).rows.length === 0,
  "guest search never returns draft content",
);
await expectError(`select public.get_leaderboard()`, [], /permission denied/, "anon cannot call leaderboard (the server reads it for guests)");
await as("service_role");
ok(Array.isArray((await db.query(`select * from public.get_leaderboard(null, 'all', 10)`)).rows), "the server (service role) can read the leaderboard for guests");
ok(Array.isArray((await db.query(`select * from public.get_module_leaderboard('e4000000-0000-4000-8000-000000000001', 10)`)).rows), "the server can read module leaderboards for guests");
await as("anon");
await expectError(`select id from public.site_themes`, [], /permission denied/, "anon cannot read site themes");
await expectError(`select public.activate_site_theme('00000000-0000-4000-8000-000000000001')`, [], /permission denied/, "anon cannot activate a site theme");
ok((await one(`select public.ping() as p`)).p === 1, "anon can ping (keep-alive)");

// ---- student
await as("authenticated", student);
ok((await db.query(`select id from modules`)).rows.length === 10, "student sees the 10 published modules (not drafts)");
ok((await db.query(`select id from manual_questions`)).rows.length === 0, "student cannot read manual questions");
ok((await db.query(`select id from profiles`)).rows.length === 1, "student sees only own profile");
ok((await db.query(`select key from app_settings`)).rows.length === 0, "student cannot read settings");
ok((await db.query(`select id from public.site_themes`)).rows.length === 0, "student cannot read admin-managed site themes");
await expectError(
  `insert into public.site_themes (name, light_palette, dark_palette) values ('Student theme', '{}'::jsonb, '{}'::jsonb)`,
  [],
  /row-level security|permission denied/,
  "student cannot create site themes",
);
await expectError(
  `select public.activate_site_theme('00000000-0000-4000-8000-000000000001')`,
  [],
  /FORBIDDEN/,
  "student cannot activate site themes",
);
await expectError(`insert into modules (slug, title) values ('x','x')`, [], /row-level security|permission/, "student cannot create modules");
await expectError(`update profiles set role='admin' where id=$1`, [student], /permission denied/, "student cannot change own role");
await expectError(`update profiles set avatar_url='https://evil.example/x.png' where id=$1`, [student], /permission denied/, "student cannot set avatar_url directly");
await expectError(`update profiles set onboarded=false where id=$1`, [student], /permission denied/, "student cannot change onboarded flag");
await db.query(`update profiles set tutorial_prompt_completed=true where id=$1`, [student]);
ok((await one(`select tutorial_prompt_completed from profiles where id=$1`, [student])).tutorial_prompt_completed === true,
  "student can complete their own tutorial invitation");
await expectError(`update profiles set username='support' where id=$1`, [student], /USERNAME_TAKEN/, "student cannot take a reserved username");
await db.query(`update profiles set username='student_one' where id=$1`, [student]);
await expectError(`update profiles set username='student_two' where id=$1`, [student], /USERNAME_COOLDOWN/, "30-day username cooldown");
await expectError(`insert into quiz_attempts (user_id, mode, module_ids, question_types, question_count) values ($1,'practice','{}','{identification}',5)`, [student], /permission denied/, "student cannot insert attempts");
const privateCardId = (await one(
  `insert into user_flashcards (user_id, card_type, front, back, choices)
   values ($1, 'multiple_choice', 'Which one?', 'B', array['A', 'B']) returning id`,
  [student],
)).id;
ok((await db.query(`select id from user_flashcards where id=$1`, [privateCardId])).rows.length === 1,
  "student can create and read their own private flashcard");
await expectError(
  `insert into user_flashcards (user_id, front, back) values ($1, 'Not yours', 'Nope')`,
  [admin],
  /row-level security/,
  "student cannot create a private flashcard for another user",
);
await as("authenticated", admin);
ok((await db.query(`select id from user_flashcards where id=$1`, [privateCardId])).rows.length === 0,
  "private flashcards are not visible to other users or admins");
ok((await db.query(`delete from user_flashcards where id=$1 returning id`, [privateCardId])).rows.length === 0,
  "another user cannot delete a private flashcard");
await as("authenticated", student);
await expectError(`select public.rate_limit_hit('k', 5, 60)`, [], /permission denied/, "student cannot call rate limiter");
await expectError(`select public.create_attempt('{}'::jsonb, '[]'::jsonb)`, [], /permission denied/, "student cannot call create_attempt");
await expectError(`truncate quiz_attempts`, [], /permission denied/, "student cannot truncate");
await expectError(`select * from public.get_most_missed_terms('e4000000-0000-4000-8000-000000000001')`, [], /FORBIDDEN/, "student cannot run admin report");
ok((await db.query(`select * from public.search_content('recruitment')`)).rows.length >= 1, "search_content works for students");
ok((await db.query(`select * from public.search_content('draftvisibilitymarker')`)).rows.length === 0, "students cannot search draft modules");
await expectError(`insert into storage.objects (bucket_id, name) values ('avatars', '${admin}/11111111-1111-4111-8111-111111111111.webp')`, [], /row-level security/, "student cannot upload into another user's avatar folder");
await db.query(`insert into storage.objects (bucket_id, name) values ('avatars', '${student}/11111111-1111-4111-8111-111111111111.webp')`);
ok(true, "student can upload own avatar");
await expectError(`insert into storage.objects (bucket_id, name) values ('module-images', 'e4000000-0000-4000-8000-000000000001/11111111-1111-4111-8111-111111111111.webp')`, [], /row-level security/, "student cannot upload module images");
await expectError(`insert into storage.objects (bucket_id, name) values ('module-originals', 'e4000000-0000-4000-8000-000000000001/source.pdf')`, [], /row-level security/, "student cannot upload original module files");
await as(null);
const moduleImagesBucket = await one(`select public, file_size_limit, allowed_mime_types from storage.buckets where id='module-images'`);
ok(moduleImagesBucket.public === true, "seeded module image bucket remains public");
ok(
  moduleImagesBucket.file_size_limit === 2097152 && moduleImagesBucket.allowed_mime_types.includes("image/webp"),
  "module image bucket enforces its size and MIME restrictions",
);
const originalsBucket = await one(`select public, file_size_limit, allowed_mime_types from storage.buckets where id='module-originals'`);
ok(originalsBucket.public === false, "module original bucket is private");
ok(
  originalsBucket.file_size_limit === 31457280 && originalsBucket.allowed_mime_types.includes("application/pdf"),
  "migration enforces original bucket size and MIME restrictions",
);

const draftSourceModuleId = "00000000-0000-4000-8000-00000000f101";
await as("service_role");
await db.query(`insert into modules (id, slug, title, status) values ($1, 'original-policy-check', 'Original Policy Check', 'draft')`, [draftSourceModuleId]);
await db.query(`insert into storage.objects (bucket_id, name) values
  ('module-originals', 'e4000000-0000-4000-8000-000000000001/source.pdf'),
  ('module-originals', '${draftSourceModuleId}/source.pptx')`);
const validDocxModuleId = "00000000-0000-4000-8000-00000000f102";
await db.query(
  `insert into modules (id, slug, title, status, original_format_kind, original_file_path, original_file_name, original_file_mime_type, original_file_size, original_projection_path)
   values ($1, 'original-meta-check', 'Original Meta Check', 'draft', 'docx', $2, 'Lecture.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 1024, $3)`,
  [validDocxModuleId, `${validDocxModuleId}/source.docx`, `${validDocxModuleId}/projection.html`],
);
ok(true, "valid original-file metadata is accepted");
await expectError(
  `insert into modules (id, slug, title, status, original_format_kind)
   values ($1, 'partial-original-meta', 'Partial Original Meta', 'draft', 'pdf')`,
  ["00000000-0000-4000-8000-00000000f104"],
  /modules_original_file_path_check|modules_original_file_metadata_check/,
  "partial original-file metadata is rejected",
);
await expectError(
  `insert into modules (id, slug, title, status, original_format_kind, original_file_path, original_file_name, original_file_mime_type, original_file_size, original_projection_path)
   values ($1, 'bad-original-meta', 'Bad Original Meta', 'draft', 'docx', $2, 'Lecture.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 1024, $3)`,
  ["00000000-0000-4000-8000-00000000f103", "00000000-0000-4000-8000-00000000f103/source.pdf", "00000000-0000-4000-8000-00000000f103/projection.html"],
  /modules_original_file_path_check|modules_original_file_metadata_check/,
  "original metadata path must match its format",
);
await as("authenticated", student);
const studentOriginals = (await db.query(`select name from storage.objects where bucket_id='module-originals'`)).rows.map((row) => row.name);
ok(studentOriginals.includes('e4000000-0000-4000-8000-000000000001/source.pdf'), "student can read originals for published modules");
ok(!studentOriginals.includes(`${draftSourceModuleId}/source.pptx`), "student cannot read originals for drafts");
await as("authenticated", admin);
ok((await db.query(`select name from storage.objects where bucket_id='module-originals' and name='${draftSourceModuleId}/source.pptx'`)).rows.length === 1, "admin can read private originals for drafts");
await db.query(`insert into storage.objects (bucket_id, name) values ('module-originals', '${validDocxModuleId}/source.docx')`);
ok(true, "admin can upload a retained source file");
await db.query(`insert into storage.objects (bucket_id, name) values ('module-originals', '${draftSourceModuleId}/projection.html')`);
await expectError(`insert into storage.objects (bucket_id, name) values ('module-originals', '${draftSourceModuleId}/source.exe')`, [], /row-level security/, "admin original upload policy restricts file paths");
await as("anon");
await expectError(`select * from storage.objects where bucket_id='module-originals'`, [], /permission denied/, "anonymous visitors cannot list private originals");

// ---- quiz engine (service role)
await as("service_role");
const items = JSON.stringify([
  { position: 1, type: "identification", key_term_id: null, manual_question_id: null, section_id: null, prompt: "_____ is learning", prompt_image_path: null, choices: null, correct_answer: "conditioning", accepted_answers: [], explanation: "x" },
  { position: 2, type: "true_false", key_term_id: null, manual_question_id: null, section_id: null, prompt: "T?", prompt_image_path: null, choices: null, correct_answer: "true", accepted_answers: [], explanation: null },
]);
const practice = (await one(`select public.create_attempt($1::jsonb, $2::jsonb) as id`, [JSON.stringify({ user_id: student, mode: "practice", challenge_id: "", module_ids: ["e4000000-0000-4000-8000-000000000001"], question_types: ["identification", "true_false"], question_count: 2, time_limit_seconds: "" }), items])).id;
const item1 = (await one(`select id from quiz_attempt_items where attempt_id=$1 and position=1`, [practice])).id;

await as("authenticated", student);
ok((await db.query(`select * from quiz_attempt_items where attempt_id=$1`, [practice])).rows.length === 0, "items (answers) hidden while attempt in progress");
ok((await db.query(`select * from quiz_attempts where id=$1`, [practice])).rows.length === 1, "owner can read own attempt row");

await as("service_role");
ok((await one(`select public.record_answer($1,$2,$3,'conditioning',true) as r`, [practice, item1, student])).r === "OK", "record_answer OK");
ok((await one(`select public.record_answer($1,$2,$3,'other',false) as r`, [practice, item1, student])).r === "ALREADY_ANSWERED", "first answer is final");
ok((await one(`select public.record_answer($1,$2,$3,'x',false) as r`, [practice, item1, admin])).r === "NOT_FOUND", "cannot answer someone else's attempt");
const fin = await one(`select * from public.finalize_attempt($1)`, [practice]);
ok(fin.status === "finished" && fin.correct_count === 1 && fin.score === 100, `practice finalized: score ${fin.score}`);
await as("authenticated", student);
ok((await db.query(`select * from quiz_attempt_items where attempt_id=$1`, [practice])).rows.length === 2, "items visible after finishing practice");
await as("authenticated", admin);
ok((await db.query(`select * from quiz_attempt_items where attempt_id=$1`, [practice])).rows.length === 2, "admin can read items");

// challenge: answers hidden while the attempt runs, shown once it is finished
await as("service_role");
const chId = "e4000000-0000-4000-8006-000000000004"; // seeded "Timed Challenge"
const challenge = (await one(`select public.create_attempt($1::jsonb, $2::jsonb) as id`, [JSON.stringify({ user_id: student, mode: "challenge", challenge_id: chId, module_ids: [], question_types: ["identification"], question_count: 2, time_limit_seconds: 120 }), items])).id;
const citem = (await one(`select id from quiz_attempt_items where attempt_id=$1 and position=1`, [challenge])).id;
await db.query(`select public.record_answer($1,$2,$3,'conditioning',true)`, [challenge, citem, student]);
await as("authenticated", student);
ok((await db.query(`select * from quiz_attempt_items where attempt_id=$1`, [challenge])).rows.length === 0, "challenge answers hidden while the attempt is in progress");
await as("service_role");
const cfin = await one(`select * from public.finalize_attempt($1)`, [challenge]);
ok(cfin.score > 100 && cfin.score <= 150 && cfin.counts_for_weekly === true && cfin.week_start !== null, `challenge scored with speed bonus: ${cfin.score}, weekly=${cfin.counts_for_weekly}`);
await as("authenticated", student);
ok((await db.query(`select * from quiz_attempt_items where attempt_id=$1`, [challenge])).rows.length === 2, "challenge answers shown once the attempt is finished");
const lb = (await db.query(`select * from public.get_leaderboard(null,'all',50)`)).rows;
ok(lb.length === 1 && lb[0].is_me && lb[0].name === "student_one" && lb[0].username === "student_one", "leaderboard shows name, username and is_me");
const lbw = (await db.query(`select * from public.get_leaderboard($1,'weekly',50)`, [chId])).rows;
ok(lbw.length === 1, "weekly leaderboard counts first attempt");

// second challenge attempt this week: does not count for weekly
await as("service_role");
const c2 = (await one(`select public.create_attempt($1::jsonb, $2::jsonb) as id`, [JSON.stringify({ user_id: student, mode: "challenge", challenge_id: chId, module_ids: [], question_types: ["identification"], question_count: 2, time_limit_seconds: 120 }), items])).id;
const c2f = await one(`select * from public.finalize_attempt($1)`, [c2]);
ok(c2f.counts_for_weekly === false, "second weekly attempt does not count");

// overdue challenge gets finalized and late answers are rejected
const c3 = (await one(`select public.create_attempt($1::jsonb, $2::jsonb) as id`, [JSON.stringify({ user_id: student, mode: "challenge", challenge_id: chId, module_ids: [], question_types: ["identification"], question_count: 2, time_limit_seconds: 60 }), items])).id;
await db.query(`update quiz_attempts set started_at = now() - interval '2 minutes' where id=$1`, [c3]);
const c3item = (await one(`select id from quiz_attempt_items where attempt_id=$1 and position=1`, [c3])).id;
ok((await one(`select public.record_answer($1,$2,$3,'conditioning',true) as r`, [c3, c3item, student])).r === "TIME_UP", "late challenge answer rejected (TIME_UP)");
await db.query(`select public.finalize_stale_attempts($1)`, [student]);
ok((await one(`select status, duration_ms from quiz_attempts where id=$1`, [c3])).duration_ms === 60000, "overdue challenge finalized with capped duration");

// per-module board: a custom-mix run only scores on the modules whose questions were answered right
await as("service_role");
const [modA, modB, modC] = ["01", "02", "03"].map((n) => `e4000000-0000-4000-8000-0000000000${n}`);
const termA = (await one(`select id from key_terms where module_id=$1 limit 1`, [modA])).id;
const termB = (await one(`select id from key_terms where module_id=$1 limit 1`, [modB])).id;
const mixItem = (position, key_term_id) => ({ position, type: "identification", key_term_id, manual_question_id: null, section_id: null, prompt: "?", prompt_image_path: null, choices: null, correct_answer: "x", accepted_answers: [], explanation: null });
const mix = (await one(`select public.create_attempt($1::jsonb, $2::jsonb) as id`, [JSON.stringify({ user_id: student, mode: "challenge", challenge_id: chId, module_ids: [modA, modB], question_types: ["identification"], question_count: 2, time_limit_seconds: 120 }), JSON.stringify([mixItem(1, termA), mixItem(2, termB)])])).id;
const mixItems = (await db.query(`select id, position from quiz_attempt_items where attempt_id=$1 order by position`, [mix])).rows;
await db.query(`select public.record_answer($1,$2,$3,'x',true)`, [mix, mixItems[0].id, student]);
await db.query(`select public.record_answer($1,$2,$3,'y',false)`, [mix, mixItems[1].id, student]);
await db.query(`select * from public.finalize_attempt($1)`, [mix]);
await as("authenticated", student);
const boardA = (await db.query(`select * from public.get_module_leaderboard($1, 50)`, [modA])).rows;
ok(boardA.length === 1 && boardA[0].is_me && boardA[0].score > 100 && boardA[0].score <= 150, `module board counts that module's correct answers (${boardA[0]?.score})`);
ok((await db.query(`select * from public.get_module_leaderboard($1, 50)`, [modB])).rows.length === 0, "module board ignores runs with no correct answers on that module");
ok((await db.query(`select * from public.get_module_leaderboard($1, 50)`, [modC])).rows.length === 0, "module board ignores runs that didn't include the module");
await as("service_role");

// rate limiter
let allowed = 0;
for (let i = 0; i < 7; i++) if ((await one(`select public.rate_limit_hit('signin:test', 5, 60) as ok`)).ok) allowed++;
ok(allowed === 5, `rate limiter allows exactly the limit (${allowed}/7)`);

// ---- admin: save_module_content, locks, last admin
await as("authenticated", admin);
ok((await db.query(`select id from modules where id=$1`, [draftSearchModuleId])).rows.length === 1, "admin RLS can inspect draft modules");
const userSiteThemeColumn = await one(
  `select exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='profiles' and column_name='site_theme_id'
  ) as present`,
);
ok(userSiteThemeColumn.present === false, "per-user site theme preference is removed");
ok((await db.query(`select id from public.site_themes where is_preset`)).rows.length === 3, "admin can read the three protected site theme presets");
await expectError(
  `update public.site_themes set name='Changed preset' where preset_key='default'`,
  [],
  /SITE_THEME_PRESET_IMMUTABLE/,
  "preset identity and labels cannot be edited directly",
);
const botanicalPresetId = "00000000-0000-4000-8000-000000000001";
const bluePresetId = "00000000-0000-4000-8000-000000000003";
await db.query(
  `update public.site_themes
   set dark_source_theme_id=$1,
       dark_source_mode='light',
       dark_palette=(select light_palette from public.site_themes where id=$1)
   where id=$2`,
  [botanicalPresetId, bluePresetId],
);
const crossModePreset = await one(
  `select dark_source_theme_id, dark_source_mode, dark_palette->>'accent' as accent
   from public.site_themes where id=$1`,
  [bluePresetId],
);
ok(
  crossModePreset.dark_source_theme_id === botanicalPresetId &&
    crossModePreset.dark_source_mode === "light" &&
    crossModePreset.accent === "#245A1F",
  "admin can connect a preset dark mode to another preset's light palette",
);
await expectError(
  `update public.site_themes
   set dark_palette=jsonb_set(dark_palette, '{accent}', '"#000000"'::jsonb)
   where id=$1`,
  [bluePresetId],
  /SITE_THEME_PRESET_IMMUTABLE/,
  "preset palettes cannot be changed without a matching source connection",
);
await db.query(
  `update public.site_themes
   set dark_source_theme_id=$1,
       dark_source_mode='dark',
       dark_palette=(select dark_palette from public.site_themes where id=$1)
   where id=$1`,
  [bluePresetId],
);
await expectError(
  `delete from public.site_themes where preset_key='default'`,
  [],
  /SITE_THEME_PRESET_IMMUTABLE/,
  "presets cannot be deleted",
);
const copiedSiteThemeId = "00000000-0000-4000-8000-000000000004";
await db.query(
  `insert into public.site_themes (id, name, description, source_preset_key, light_source_theme_id, dark_source_theme_id, light_palette, dark_palette, created_by, updated_by)
   select $1, 'Theme copy', description, preset_key, id, id, light_palette, dark_palette, $2, $2
   from public.site_themes where preset_key='default'`,
  [copiedSiteThemeId, admin],
);
const noImagePalette = await one(
  `select public.is_site_theme_palette(light_palette - 'imageUrl') as valid
   from public.site_themes where preset_key='default'`,
);
ok(noImagePalette.valid === true, "site theme palette validation accepts color-only palettes");
await db.query(`select public.activate_site_theme($1)`, [copiedSiteThemeId]);
ok((await one(`select count(*)::int as n from public.site_themes where is_active`)).n === 1, "theme activation keeps exactly one active palette pair");
ok((await one(`select is_active from public.site_themes where id=$1`, [copiedSiteThemeId])).is_active === true, "admin can activate a saved theme copy");
ok((await db.query(`select * from public.search_content('draftvisibilitymarker')`)).rows.length === 0, "student-facing search excludes drafts even for admins");
const mod = await one(`select id, updated_at::text as ts from modules where slug='week-01-recruitment-and-placement-dole'`);
await db.query(`update modules set editing_by=$1, editing_heartbeat_at=now() where id=$2`, [admin, mod.id]);
const afterLock = await one(`select updated_at::text as ts from modules where id=$1`, [mod.id]);
ok(afterLock.ts === mod.ts, "lock heartbeat does not bump updated_at");
const meta = { title: "Intro to Conditioning v2", subtitle: "", subject_id: "e4000000-0000-4000-8100-000000000101", difficulty: "beginner", year_levels: [1], exam_periods: ["prelims"], cover_path: null, footer: null, question_mix: "auto_and_manual", authors: ["A", "B"], tags: [{ name: "Learning Theory", slug: "learning-theory" }] };
const sections = [{ id: "e4000001-0000-4000-8001-000000000001", position: 0, title: "Classical Conditioning", content: { type: "doc", content: [] }, content_text: "Classical conditioning is learning." }];
const terms = [{ section_id: "e4000001-0000-4000-8001-000000000001", term: "Classical conditioning", normalized: "classical conditioning", sentence: "Classical conditioning is learning.", definition: null, source: "bold" }];
await expectError(`select public.save_module_content($1, now() - interval '1 day', $2, $3, $4)`, [mod.id, meta, JSON.stringify(sections), JSON.stringify(terms)], /CONFLICT/, "stale updated_at -> CONFLICT");
const saved = await one(`select public.save_module_content($1, $2::timestamptz, $3, $4, $5) as ts`, [mod.id, mod.ts, meta, JSON.stringify(sections), JSON.stringify(terms)]);
ok(Boolean(saved.ts), "save_module_content succeeds with current token");
ok((await one(`select count(*)::int as n from sections where module_id=$1 and deleted_at is null`, [mod.id])).n === 1, "missing section soft-deleted");
ok((await one(`select count(*)::int as n from key_terms where module_id=$1 and source='bold'`, [mod.id])).n === 1, "bold terms not in payload deleted (glossary terms kept)");
ok((await one(`select count(*)::int as n from module_authors where module_id=$1`, [mod.id])).n === 2, "authors replaced");
ok((await one(`select count(*)::int as n from tags where slug='learning-theory'`)).n === 1, "new tag created");
await as(null);
await db.exec(`insert into modules (id, slug, title) values ('00000000-0000-4000-8000-00000000f000','other','Other');
  insert into sections (id, module_id, position) values ('00000000-0000-4000-8000-00000000f001','00000000-0000-4000-8000-00000000f000',0);`);
await as("authenticated", admin);
await expectError(`select public.save_module_content($1, $2::timestamptz, $3, $4, '[]'::jsonb)`, [mod.id, saved.ts, meta, JSON.stringify([{ ...sections[0], id: "00000000-0000-4000-8000-00000000f001" }])], /INVALID_SECTION/, "cannot move a section from another module");
await expectError(`select public.save_module_content($1, $2::timestamptz, $3, $4, '[]'::jsonb)`, [mod.id, mod.ts, meta, JSON.stringify(sections)], /CONFLICT/, "old token rejected after a save");
await db.query(`update modules set editing_by=$1, editing_heartbeat_at=now() where id=$2`, [student, mod.id]).catch(() => {});

await as("authenticated", student);
await expectError(`select public.save_module_content($1, now(), '{}'::jsonb, '[]'::jsonb, '[]'::jsonb)`, [mod.id], /FORBIDDEN/, "student cannot save module content");

await as(null);
await expectError(`update profiles set role='student' where id=$1`, [admin], /LAST_ADMIN/, "cannot demote the last admin");
await expectError(`delete from auth.users where id=$1`, [admin], /LAST_ADMIN/, "cannot delete the last admin");

await as("authenticated", student);
const weak = (await db.query(`select * from public.get_weak_items(null)`)).rows;
ok(Array.isArray(weak), `get_weak_items runs (${weak.length} rows)`);

// Idempotency: every migration + seed must be safely re-runnable on a populated database.
await as(null);
try {
  const before = (await db.query(`select count(*)::int n from quiz_attempts`)).rows[0].n;
  for (const f of readdirSync(migDir).sort()) await db.exec(readFileSync(join(migDir, f), "utf8"));
  await db.exec(readFileSync(join(root, "supabase/seed.sql"), "utf8"));
  const after = (await db.query(`select count(*)::int n from quiz_attempts`)).rows[0].n;
  ok(before === after && before > 0, `migrations re-run cleanly and keep data (${after} attempts kept)`);
} catch (e) {
  ok(false, `migrations re-run cleanly -> ${e.message}`);
}

console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
process.exit(failures ? 1 : 0);
