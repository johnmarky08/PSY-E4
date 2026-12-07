// Bundles everything a Supabase project needs into ONE file you paste into the
// Supabase SQL Editor (works even when your network blocks Postgres ports):
//
//   supabase/.bundle/setup.sql
//     1. every migration in supabase/migrations (in order): schema, RLS, functions, storage
//     2. seed.sql: the 10 PSY E4 default modules and the timed challenge
//     3. the default admin account from DEFAULT_ADMIN_* in .env.local / .env
//
// SAFE to run any number of times: it creates what is missing, updates functions and
// policies, and keeps all data (existing modules, users and passwords are left alone).
//
// Rarely needed, destructive, run BEFORE setup.sql when you want them:
//   supabase/reset.sql         wipes all app data and user accounts (setup.sql then rebuilds)
//   supabase/wipe-content.sql  wipes modules, labels, attempts, progress (keeps users);
//                              setup.sql then loads the default modules again
//
// seed.sql is generated from supabase/seed/modules by scripts/build-seed.mjs (run
// automatically before this script).
//
// Usage: npm run db:bundle   (add --no-seed to leave the default modules out)
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migDir = join(root, "supabase/migrations");
const outDir = join(root, "supabase/.bundle");
const withSeed = !process.argv.includes("--no-seed");

// ---------------------------------------------------------------- env (.env.local wins over .env)
function readEnvFile(file) {
  const path = join(root, file);
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}
const env = { ...readEnvFile(".env"), ...readEnvFile(".env.local"), ...process.env };

// ---------------------------------------------------------------- default admin
const sql = (v) => `'${String(v).replace(/'/g, "''")}'`;

function adminBlock() {
  const name = (env.DEFAULT_ADMIN_NAME ?? "").trim();
  const username = (env.DEFAULT_ADMIN_USERNAME ?? "").trim().toLowerCase();
  const email = (env.DEFAULT_ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = env.DEFAULT_ADMIN_PASSWORD ?? "";
  if (!email || !password || !username) {
    console.warn("DEFAULT_ADMIN_EMAIL / DEFAULT_ADMIN_USERNAME / DEFAULT_ADMIN_PASSWORD not set: setup.sql creates no admin account.");
    return null;
  }
  if (!/^[a-z0-9_.]{3,20}$/.test(username)) throw new Error("DEFAULT_ADMIN_USERNAME: 3-20 characters, a-z 0-9 _ . only");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("DEFAULT_ADMIN_EMAIL is not an email address");
  if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    throw new Error("DEFAULT_ADMIN_PASSWORD: at least 8 characters with a letter and a digit (the app's password rule)");
  }
  return `-- ===================================================== default admin account
-- From DEFAULT_ADMIN_* in .env. Created only when no account has this email; re-running
-- never changes the password or the username. The account is always made an active admin.
-- The username may be a reserved one (e.g. psye4): reserved names exist so that nobody
-- else can register them, and this block assigns it directly as the database owner.
create extension if not exists pgcrypto with schema extensions;

do $admin$
declare
  v_email    text := ${sql(email)};
  v_username text := ${sql(username)};
  v_name     text := ${sql(name || username)};
  v_id       uuid;
begin
  select id into v_id from auth.users where lower(email) = v_email limit 1;

  if v_id is null then
    v_id := gen_random_uuid();
    -- The sign-up trigger (handle_new_user) creates the profile. It refuses reserved
    -- usernames, so sign up with a temporary one and rename right after.
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
            extensions.crypt(${sql(password)}, extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object('username', 'setup_' || substr(replace(v_id::text, '-', ''), 1, 12),
                               'display_name', v_name),
            now(), now(), '', '', '', '');

    insert into auth.identities (id, user_id, provider_id, identity_data, provider,
                                 last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text,
            jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
            'email', now(), now(), now());

    update public.profiles set username = v_username, display_name = v_name where id = v_id;
    -- The rename above starts the 30-day username cooldown; the admin did not choose it.
    update public.profiles set username_changed_at = null where id = v_id;
  end if;

  update public.profiles set role = 'admin', is_active = true, onboarded = true
   where id = v_id and (role <> 'admin' or not is_active or not onboarded);

  -- Only this account defaults to the PSY E4 logo (allowed by migration 0002). Other accounts with
  -- no picture show their initial. An uploaded picture is never replaced.
  update public.profiles set avatar_url = '/psy-e4-logo.png'
   where id = v_id and avatar_url is null;
end
$admin$;
`;
}

// ---------------------------------------------------------------- build
const files = readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort();
const body = [];
for (const f of files) {
  body.push(`-- ===================================================== ${f}`);
  body.push(readFileSync(join(migDir, f), "utf8"));
}
if (withSeed) {
  body.push("-- ===================================================== seed.sql");
  body.push(readFileSync(join(root, "supabase/seed.sql"), "utf8"));
}
const admin = adminBlock();
if (admin) body.push(admin);

const setup = [
  `-- PSY E4 setup: ${files.length} migrations${withSeed ? " + default modules" : ""}${admin ? " + default admin" : ""}. Generated by scripts/bundle-sql.mjs.`,
  "-- The only file a new Supabase project needs: paste it into the SQL Editor and run it.",
  "-- Safe to re-run: creates what is missing and updates functions/policies; existing data is kept.",
  "-- The SQL Editor may warn about \"destructive operations\" (drop policy if exists + create policy)",
  "-- and \"tables without RLS\" (RLS is enabled further down the file): run it as written.",
  ...(admin ? ["-- Contains the default admin password from .env: do not share or commit this file."] : []),
  "",
  ...body,
].join("\n");

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "setup.sql"), setup);
// Older versions also wrote these; remove them so nobody runs a stale copy.
for (const old of ["fresh.sql", "replace-modules.sql"]) rmSync(join(outDir, old), { force: true });
console.log(`Wrote supabase/.bundle/setup.sql (${files.length} migrations${withSeed ? " + default modules" : ""}${admin ? ` + admin ${env.DEFAULT_ADMIN_EMAIL}` : ""}).`);
