# PSY E4 — Setup (Supabase, Netlify, Vercel, GitHub)

Do these once, in order. Everything is on free plans. Sign-in is **email + password only** (no Google or other OAuth), and it's **optional**: visitors can use the site as guests, with their progress saved in their browser. Steps marked **(dashboard)** happen in your browser.

> **Network note:** many school and home networks block the Postgres ports (5432 / 6543). If that's the case for you, `supabase db push` fails with "Connection timed out" or hangs at "Initialising login role…". Section 3 therefore uses the **SQL Editor**, which works over normal HTTPS. The CLI is optional (section 3B).

## Your to-do list

Everything you need to do, in order. Each item links to the section with the details.

**Supabase**

1. [ ] Create the Supabase project in the region closest to your students, e.g. Singapore ([§1](#1-create-the-supabase-project-dashboard)).
2. [ ] Fill in `.env.local` (or `.env`): the Supabase keys, the site URL, Gmail and the default admin ([§2](#2-environment-file-your-computer)).
3. [ ] Run `npm install`, then `npm run db:bundle` ([§3A](#3a-sql-editor-recommended-works-on-any-network)).
4. [ ] Paste `supabase/.bundle/setup.sql` into the **SQL Editor** and run it as written ([§3A](#3a-sql-editor-recommended-works-on-any-network)).
5. [ ] Check that the 10 modules and your admin exist ([§3A step 6](#3a-sql-editor-recommended-works-on-any-network)).
6. [ ] Run `npm run db:images` to upload the module pictures ([§3A](#3a-sql-editor-recommended-works-on-any-network)).
7. [ ] Run the Security Advisor ([§3C](#3c-security-check-dashboard)).
8. [ ] Set up the auth settings: email provider, URL configuration, **rate limits 600 / 1800** and **asymmetric JWT keys** ([§4](#4-auth-settings-dashboard)).
9. [ ] Create a Gmail App Password for reset emails ([§4](#password-reset-email-gmail--nodemailer)).

**App**

10. [ ] Run `npm run dev`, sign in as the default admin (`psye4`) and **change its password** ([§5](#5-run-the-app-and-sign-in-as-admin)).
11. [ ] Smoke test Study, Practice and Challenges ([§5](#5-run-the-app-and-sign-in-as-admin)).

**Netlify, Vercel and GitHub** (the app is deployed on both hosts; skip the one you don't use)

12. [ ] Create the Netlify site, set the **functions region** to match Supabase, add the environment variables and deploy ([§6](#6-netlify)).
13. [ ] Create the Vercel project, set the **function region** to match Supabase, add the same environment variables and deploy ([§6B](#6b-vercel)).
14. [ ] Set the Supabase **Site URL** to your main address and add both hosts' redirect URLs ([§6](#6-netlify)).
15. [ ] Add the GitHub secrets and run keep-alive and backup once ([§7](#7-github-actions-keep-alive-and-encrypted-backups)).
16. [ ] Go through the [launch checklist](#launch-checklist).

**Later, whenever the migrations or default modules change:** run `npm run db:bundle` and run `setup.sql` again. It keeps all data.

> **Migrations were squashed (December 2026):** the 28 earlier migrations are now 11 files that create the final schema directly. Use them on a **new** Supabase project. A database built from the old files can't simply re-run the new `setup.sql` (for example, `get_leaderboard` now returns an extra `username` column, which `create or replace` can't change); start a fresh project, or run `supabase/reset.sql` first.

---

## 1. Create the Supabase project (dashboard)

1. Go to <https://supabase.com/dashboard> → **New project**.
   - **Name:** `psy-e4`
   - **Database password:** click *Generate*, then **save it in a password manager**. Prefer letters and numbers only (special characters must be URL-encoded in connection strings).
   - **Region:** the one closest to your users (e.g. Singapore or Tokyo).
2. Wait until the project shows as healthy.
3. Open **Project Settings → API Keys** (or the green **Connect** button) and copy:
   - **Project URL**: goes in `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / publishable key**: goes in `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role / secret key**: goes in `SUPABASE_SERVICE_ROLE_KEY` (**never share or commit it; never give it a `NEXT_PUBLIC_` name**)

## 2. Environment file (your computer)

```bash
cp .env.example .env.local
```

Fill in (`.env` also works; both are git-ignored):

| Key | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL (step 1) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | service role / secret key |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` for now |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | the Gmail account that sends reset emails (see §4) |
| `APP_TIMEZONE` | `Asia/Manila` |
| `DEFAULT_ADMIN_NAME` | `PSY E4 Admin` |
| `DEFAULT_ADMIN_USERNAME` | `psye4` |
| `DEFAULT_ADMIN_EMAIL` | the admin's email, e.g. `cas.psy.e4@gmail.com` |
| `DEFAULT_ADMIN_PASSWORD` | the first password: 8+ characters with a letter and a digit. Change it after the first sign-in. |
| `GUEST_QUIZ_SECRET` | optional. Seals guest quiz answer keys. Leave it unset to derive one from the service role key. |
| `DEV_ALLOWED_HOSTS` | optional, local development only: extra hosts (comma-separated, e.g. your LAN IP) allowed to open `next dev`, for testing on a phone. |

The `DEFAULT_ADMIN_*` values are only read by `npm run db:bundle` to create the admin account in `setup.sql`. The app itself doesn't use them, so Netlify and Vercel don't need them.

## 3. Create the database

### 3A. SQL Editor (recommended, works on any network)

1. Make sure the `DEFAULT_ADMIN_*` values are set in `.env.local` / `.env` (step 2).

2. On your computer, build the SQL file:

   ```bash
   npm install        # first time only
   npm run db:bundle
   ```

   This writes **one** file, `supabase/.bundle/setup.sql` (it first rebuilds `supabase/seed.sql` from the module files in `supabase/seed/modules/`). It is the only file a new project needs:

   - every migration (schema, RLS, functions, Storage buckets and policies),
   - the 10 PSY E4 default modules and the timed challenge, listed Week 10 first under **Newest**,
   - the default admin account from step 1. It is created only if no account has that email, and re-running never changes its password or username. The username may be a reserved one such as `psye4`: reserved names only stop *other* people registering them. It is the only account that gets the PSY E4 logo as its profile picture (if it has none); everyone else shows their initial until they upload one.

   It keeps all data and is safe to run any number of times. The file contains the admin password, so don't share or commit it (`supabase/.bundle/` is git-ignored).

3. **(dashboard)** Open **SQL Editor → New query**.
4. Open `supabase/.bundle/setup.sql` in VS Code, select all (**Ctrl+A**), copy, paste it into the editor, and click **Run**.
   - The dashboard may warn about **"destructive operations"** and **"tables without Row Level Security"**. Choose the option that **runs the query as written** (not the one that adds RLS). The first warning comes from `revoke` and `drop policy if exists` + `create policy` (policies are recreated; no data is removed). The second is a false alarm: every table gets `enable row level security` further down the file.
5. You should see **"Success. No rows returned."** (An older bundle showed `?column?` / `1` instead: that also means success.)
6. Check it worked. In a new SQL Editor query, run:

   ```sql
   select username, display_name, role, is_active from public.profiles;
   select title from public.modules order by published_at desc;
   ```

   You should see `psye4 · PSY E4 Admin · admin · true`, and the 10 modules from "Week 10: Modern Recruitment, Technology, Ethics and Externship Preparation" down to "Week 1: Recruitment and Placement under DOLE".

**Starting over (rare, destructive):** run `supabase/reset.sql` (deletes all app data **and every account**, including personal flashcards and site themes) or `supabase/wipe-content.sql` (deletes modules, labels, challenges, attempts, progress and the audit log; **keeps accounts**) in the SQL Editor, then run `setup.sql` again. It rebuilds everything, reloads the default modules and recreates the admin. You don't need a reset to get new features: running `setup.sql` alone applies new migrations and keeps all data.

The full fresh start is: `reset.sql`, then `setup.sql` (both in the SQL Editor), then `npm run db:images` if the pictures are missing (they usually survive a reset).

> Each run is all-or-nothing: if it fails partway, nothing is saved. Copy the error (the `-- ====` markers show which file it came from) and report it.

**Module pictures (once per Supabase project):** the default modules' pictures live in the public `module-images` bucket. After `setup.sql` has created the buckets, run this once from the repository root (it reads `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `.env.local` / `.env`; safe to re-run):

   ```bash
   npm run db:images
   ```

   Without it the modules still work, but their pictures and covers show as broken images. The files survive `reset.sql` and `wipe-content.sql`, so you only redo this for a new project. Editing the default modules: see `supabase/seed/README.md`.

   Pictures are cached on devices for a year, and re-running replaces them at the same paths. So after a successful upload the script also sets `MODULE_IMAGE_VERSION` in `src/lib/images/url.ts` (the `?v=` on every module image URL) to the current Unix time. Commit that file and deploy, or devices keep showing the old pictures.

**After `reset.sql`:** all accounts are gone; running `setup.sql` again recreates the default admin. Uploaded files stay in Storage; empty the `avatars` and `module-originals` buckets in **Storage** if you want those gone too (keep `module-images`: it holds the default modules' pictures).

**Schema changes later:** edit or add files in `supabase/migrations/`, keep them re-runnable (`create table if not exists`, `alter table … add column if not exists`, `create or replace function`, `drop policy if exists` + `create policy`), then run `npm run db:bundle` and run `setup.sql` again. In RLS policies, wrap helper calls in a sub-select, `(select public.is_admin())`, so Postgres runs them once per query instead of once per row (see migration `0006_rls.sql`).

**Upload error: “Bucket not found”**: uploaded source documents use the private `module-originals` Storage bucket. Deploying the app does not apply database migrations. From the repository root, run `npm run db:bundle`, then run the refreshed `supabase/.bundle/setup.sql` in the **same Supabase project's SQL Editor** using step 3A. The setup is re-runnable and preserves data; migration `0007_storage.sql` creates the bucket and its access policies. Alternatively, if the project is linked to the Supabase CLI, run `npx supabase db push --remote`. In **Storage → Buckets**, verify `module-originals` exists and is private, then retry the upload.

### 3B. Supabase CLI (optional, needs open Postgres ports)

Only if your network allows outbound port 5432:

```bash
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF
npx supabase db push --remote
```

If you set up the database with 3A and later want to use the CLI, first tell it the migrations are already applied:

```bash
npx supabase migration repair --status applied 0001 0002 0003 0004 0005 0006 0007 0008 0009 0010 0011 --remote
```

### 3C. Security check (dashboard)

**Advisors → Security Advisor → Rerun linter.** There should be no "RLS disabled in public" errors. Do this after every schema change.

## 4. Auth settings (dashboard)

### Password-reset email (Gmail + Nodemailer)

The app sends password-reset emails itself; Supabase only creates the one-time token (`auth.admin.generateLink`). Links open `/auth/confirm`.

1. Turn on 2-Step Verification for the Gmail account, then create an **App password** (Google Account → Security → App passwords).
2. Set `GMAIL_USER` and `GMAIL_APP_PASSWORD` (and optionally `MAIL_FROM_NAME`) in `.env.local` and in the Netlify and Vercel environment variables.
3. A personal Gmail account sends about 500 emails a day. Template: `src/lib/email/templates.ts`.


**Authentication → Sign In / Providers → Email**

| Setting | Value |
| --- | --- |
| Enable Email provider | ON |
| Confirm email | OFF. Sign-up needs no email. |
| Secure password change | ON |
| Require current password when updating | ON |
| Minimum password length | 8 |
| Password requirements | Letters and digits |

**Authentication → URL Configuration**

- **Site URL:** `http://localhost:3000` for now; change it to your main production URL (Netlify or Vercel) in step 6.
- **Redirect URLs** (add all of these):
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/auth/callback?**`
  - `https://YOUR-SITE.netlify.app/auth/callback`
  - `https://YOUR-SITE.netlify.app/auth/callback?**`
  - `https://YOUR-PROJECT.vercel.app/auth/callback`
  - `https://YOUR-PROJECT.vercel.app/auth/callback?**`

  Password-reset links go to `/auth/confirm` and are built by the app from `NEXT_PUBLIC_SITE_URL`, so they don't need an entry here. The `/auth/callback` entries are only used if you turn **Confirm email** on.

**Authentication → Sign In / Providers**

- Leave **every provider except Email turned OFF** (Google, GitHub, Apple, …). The database refuses accounts from any other provider anyway (`PROVIDER_NOT_ALLOWED`).

**Authentication → Rate Limits**

- **Sign-ups and sign-ins** (per 5 min per IP): **600**. Logins go through the Netlify / Vercel server, so Supabase sees the server's IP for every student; the default (30) would let only 30 students sign in per 5 minutes. The app has its own per-account limiter (8 tries per account per 15 min).
- **Token refreshes** (per 5 min per IP): **1800**. Sessions are also refreshed by the server, for the same reason.

**Project Settings → JWT Keys**

- Use the new **asymmetric signing keys** (migrate from the legacy JWT secret if the project still has it). Pages then verify the session token locally instead of calling the Auth server on every page load. With the legacy secret the app still works, just slower.

## 5. Run the app and sign in as admin

1. Run `npm install`, then `npm run dev`, and open <http://localhost:3000>. The site opens on the dashboard as a guest; click **Sign In** in the top bar (or open <http://localhost:3000/login>).
2. Sign in with `DEFAULT_ADMIN_EMAIL` (or `DEFAULT_ADMIN_USERNAME`) and `DEFAULT_ADMIN_PASSWORD`. `setup.sql` already created this account as an admin, so an **Admin** link appears in the top bar.
3. Change the password in **Account → Security** after the first sign-in.

The default admin shows the PSY E4 logo as its profile picture; every other account shows its initial until it uploads a picture.

Quick smoke test:

- Signed in: **Study** shows the 10 Recruitment and Selection modules with pictures; **Practice** starts a quiz; **Challenges** lists the Timed Challenge (all modules, one module, or your own mix).
- As a guest (a private window): the dashboard says you're browsing as a guest, modules open, a practice quiz runs, and the leaderboard shows only the top 5 with names like `J*** M***` and a "To View the Full Leaderboard, Log In" prompt. **Account** pages send you to the sign-in page.
- One device per account: sign in as the same user in a second browser. The first one shows "Signed In on Another Device" and is signed out.

## 6. Netlify

1. <https://app.netlify.com> → **Add new site → Import from Git** → choose the repository. Build settings come from `netlify.toml`.
   - **Functions region:** set it to the region of your Supabase project (e.g. Singapore) in **Site configuration → Build & deploy → Functions region**, if your plan offers it. Every page makes several database calls; a server in the US talking to a database in Asia adds roughly 150–250 ms to each one.
2. **Site configuration → Environment variables:**

   | Key | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service role key (mark as **secret**) |
   | `NEXT_PUBLIC_SITE_URL` | `https://YOUR-SITE.netlify.app` (no trailing slash) |
   | `APP_TIMEZONE` | `Asia/Manila` |
   | `GMAIL_USER` | Gmail address that sends password-reset emails |
   | `GMAIL_APP_PASSWORD` | its Google App Password (mark as **secret**) |
   | `MAIL_FROM_NAME` | optional sender name, e.g. `PSY E4 Academic Hub` |
   | `GUEST_QUIZ_SECRET` | optional; a long random string (mark as **secret**). Unset = derived from the service role key. |

   Don't add `DEFAULT_ADMIN_*`, `DEV_ALLOWED_HOSTS` or `DISABLE_RATE_LIMIT` here: the admin values are only used to build `setup.sql` on your computer, and `DISABLE_RATE_LIMIT` is for local testing only.

3. Deploy.
4. **(dashboard)** Set **Site URL** in **Authentication → URL Configuration** to your main production URL (Supabase has only one; pick Netlify or Vercel), and make sure the Netlify and Vercel redirect URLs from step 4 use the real site names.

## 6B. Vercel

The same repository also deploys to Vercel. Both sites use the same Supabase project, so accounts, modules and progress are shared.

1. <https://vercel.com/new> → **Import** the repository. Vercel detects Next.js; keep the default build settings. (`netlify.toml` is ignored there; the security headers and the `/vendor` cache header come from `next.config.ts` on both hosts.)
2. **Settings → Functions → Function Region:** choose the region of your Supabase project (e.g. Singapore, `sin1`). The default is in the US, which adds the same 150–250 ms per database call as on Netlify.
3. **Settings → Environment Variables:** add the same keys as the Netlify table above, with `NEXT_PUBLIC_SITE_URL` set to the Vercel address, e.g. `https://YOUR-PROJECT.vercel.app` (no trailing slash). Each host builds its own password-reset links from its own `NEXT_PUBLIC_SITE_URL`. Mark the service role key, Gmail app password and guest quiz secret as **Sensitive**.
4. Deploy. Vercel sets `VERCEL=1` at runtime (keep **Settings → Environment Variables → Automatically expose System Environment Variables** on, the default); the app uses it to read the client IP from Vercel's own header for rate limiting, so don't set `VERCEL` yourself on Netlify.
5. **(dashboard)** Add the Vercel redirect URLs to **Authentication → URL Configuration** (step 4) if you haven't.

**Redeploying without the build cache:** **Deployments → ⋯ → Redeploy** (untick the build cache option if your dashboard shows it), or run `npx vercel --prod --force`, or set the environment variable `VERCEL_FORCE_NO_BUILD_CACHE=1` for one deploy. This never refreshes module pictures: they come from Supabase Storage (see §3A, *Module pictures*).

## 7. GitHub Actions: keep-alive and encrypted backups

GitHub's servers can reach the database even if your network can't.

Repository → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Value |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | anon key |
| `SUPABASE_DB_URL` | **Connect → Session pooler** URI with your password filled in |
| `BACKUP_PASSPHRASE` | a long random passphrase (keep it; you need it to decrypt backups) |

- **keepalive.yml:** pings the database every 3 days so the free project never pauses after a week of inactivity.
- **backup.yml:** dumps schema + data every Monday, encrypts it with your passphrase, and keeps it for 30 days. To restore: `gpg --decrypt backup.tar.gz.gpg > backup.tar.gz`.
- Run each once by hand: **Actions → (workflow) → Run workflow**.

## 8. Optional: generated database types

Needs the CLI connection from 3B:

```bash
npm run db:types   # writes src/types/database.ts
```

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `connect ECONNREFUSED 127.0.0.1:54322` | The CLI targeted a local Docker database. Add `--remote`, or use the SQL Editor (3A). |
| Hangs at "Initialising login role…" or "Connection timed out" | Your network blocks Postgres ports. Use the SQL Editor (3A), or try another network or a phone hotspot. |
| You want to start over completely | Run `supabase/reset.sql` (deletes all data and accounts), then `supabase/.bundle/setup.sql` (rebuilds everything and recreates the default admin). |
| "This email domain is not allowed" | Check **/admin/settings → Allowed email domains** (empty = anyone). |
| Email or reset link opens `/login?error=link` | The link expired or was opened in a different browser. Request a new one, and check that `NEXT_PUBLIC_SITE_URL` is your real site address. |
| "Invalid username or password" right after sign-up | If **Confirm email** is ON, click the link in the email first. |
| The SQL Editor warns about "destructive operations" or "tables without RLS" | Run the query as written. See §3A step 4. |
| The default admin can't sign in | Check the email and password in `.env`, then run `select email from auth.users;` in the SQL Editor. If the account exists with a different password, use **Forgot password**; re-running `setup.sql` never changes an existing password. If there's no account, run `npm run db:bundle` and `setup.sql` again. |
| Students get "Too many attempts" when a whole class signs in | Raise the Supabase rate limits (§4: 600 sign-ins, 1800 token refreshes per 5 min). |
| Pages load slowly | Put the Netlify functions / Vercel functions in the same region as Supabase (§6, §6B), and switch to asymmetric JWT keys (§4). |
| Guests see no modules, or an empty leaderboard; the server log says "permission denied" | The database is missing the guest-access policies (migration 0006). Run `npm run db:bundle` and `setup.sql` again. |
| Someone is signed out with "Signed In on Another Device" | Expected: an account can be used on one device at a time, and the newest sign-in wins. If it wasn't them, they should sign in again and change their password. |
| The default admin shows an initial instead of the logo | `setup.sql` sets the logo only when the admin has no picture. Run `setup.sql` again (it needs migration 0002). |

## Launch checklist

- [ ] Security Advisor shows no errors
- [ ] Module pictures uploaded (`npm run db:images`) and visible in **Study**
- [ ] Default admin password changed after the first sign-in
- [ ] Guest mode checked in a private window (modules readable, leaderboard top 5 with hidden names, Account pages ask to sign in)
- [ ] Supabase rate limits set to 600 sign-ins / 1800 token refreshes per 5 min
- [ ] Asymmetric JWT signing keys in use (**Project Settings → JWT Keys**)
- [ ] Netlify functions region and Vercel function region match the Supabase region
- [ ] `GMAIL_USER` / `GMAIL_APP_PASSWORD` set and a test reset email received
- [ ] Allowed email domains set in **/admin/settings** if outsiders should be blocked
- [ ] Netlify and Vercel production URLs in the Supabase redirect list
- [ ] GitHub secrets added; keep-alive and backup each ran once successfully
