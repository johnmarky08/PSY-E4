# PSY E4 — Setup (Supabase, Netlify, GitHub)

Do these once, in order. Everything is on free plans. Sign-in is **email + password only** (no Google or other OAuth). Steps marked **(dashboard)** happen in your browser.

> **Network note:** many school and home networks block the Postgres ports (5432 / 6543). If that's the case for you, `supabase db push` fails with "Connection timed out" or hangs at "Initialising login role…". Section 3 therefore uses the **SQL Editor**, which works over normal HTTPS. The CLI is optional (section 3B).

---

## 1. Create the Supabase project (dashboard)

1. Go to <https://supabase.com/dashboard> → **New project**.
   - **Name:** `psychquest`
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

Fill in the three Supabase values and keep `NEXT_PUBLIC_SITE_URL=http://localhost:3000`. (`.env` also works; both are git-ignored.)

## 3. Create the database

### 3A. SQL Editor (recommended, works on any network)

1. On your computer, build the SQL files:

   ```bash
   npm run db:bundle
   ```

   This writes two files:

   | File | What it does | When to use it |
   | --- | --- | --- |
   | `supabase/.bundle/setup.sql` | Creates whatever is missing and updates functions, policies and grants. **Keeps all data.** Safe to run any number of times. | First install, and every time the migrations change |
   | `supabase/.bundle/fresh.sql` | **Deletes all app data and every user account**, then builds everything from scratch with the sample data. | Starting over completely (testing, a broken database) |

2. **(dashboard)** Open **SQL Editor → New query**.
3. Open the file you want in VS Code, select all (**Ctrl+A**), copy, paste it into the editor, and click **Run**.
   - The dashboard warns about **"destructive operations"**. Click **Run anyway**. For `setup.sql` this is triggered by `revoke` statements and `drop policy if exists` (policies are dropped and recreated), and no data is removed. For `fresh.sql` the warning is real: it wipes everything.
4. You should see **"Success. No rows returned."**
5. Check it worked: **Table Editor** should list `profiles`, `modules`, `sections`, `key_terms`, `quiz_attempts`, and others. `modules` contains the sample "Introduction to Conditioning".

> Each run is all-or-nothing: if it fails partway, nothing is saved. Copy the error (the `-- ====` markers show which file it came from) and report it.

**After `fresh.sql`:** all accounts are gone. Sign up again and repeat step 5 (make yourself admin). Uploaded images stay in Storage; empty the `module-images` and `avatars` buckets in **Storage** if you want those gone too.

**Seeded module images:** after applying `setup.sql` or `fresh.sql`, run `npm run db:images` from the repository root. It uploads the local images under `supabase/seed/images` to the public `module-images` bucket at the paths used by the seed content. The command reads `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `.env.local` / `.env` and is safe to rerun.

**Schema changes later:** edit or add files in `supabase/migrations/`, keep them re-runnable (`create table if not exists`, `alter table … add column if not exists`, `create or replace function`, `drop policy if exists` + `create policy`), then run `npm run db:bundle` and run `setup.sql` again.

**Site themes and bulk deletion (migration `0019_site_theme_workspace.sql`):** From the repository root, run `npm run db:bundle`. In the same Supabase project, open **SQL Editor → New query**, paste the complete contents of the newly generated `supabase/.bundle/setup.sql`, and click **Run**. This is the preserving setup script; **do not run `fresh.sql`** because it removes users and app data. The migration creates the admin-only `site_themes` table, paired-mode links, database-protected presets, and the activation function. Verify it with:

```sql
select preset_key, name, is_active
from public.site_themes
where is_preset
order by preset_key;
```

You should see the `default`, `grayscale`, and `blue` presets, with `default` active. If you prefer the CLI and the project is linked with migration history tracked, run `npx supabase db push --remote` instead.

**Upload error: “Bucket not found”**: uploaded source documents use the private `module-originals` Storage bucket. Deploying the app does not apply database migrations. From the repository root, run `npm run db:bundle`, then run the refreshed `supabase/.bundle/setup.sql` in the **same Supabase project's SQL Editor** using step 3A. The setup is re-runnable and preserves data; migration `0011_module_original_files.sql` creates the bucket and its access policies. Alternatively, if the project is linked to the Supabase CLI, run `npx supabase db push --remote`. In **Storage → Buckets**, verify `module-originals` exists and is private, then retry the upload.

### 3B. Supabase CLI (optional, needs open Postgres ports)

Only if your network allows outbound port 5432:

```bash
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF
npx supabase db push --remote
```

If you set up the database with 3A and later want to use the CLI, first tell it the migrations are already applied:

```bash
npx supabase migration repair --status applied 0001 0002 0003 0004 0005 0006 0007 0008 0009 0010 0011 0012 0013 0014 0015 0016 0017 0018 0019 0020 0021 0022 0023 0024 0025 --remote
```

### 3C. Security check (dashboard)

**Advisors → Security Advisor → Rerun linter.** There should be no "RLS disabled in public" errors. Do this after every schema change.

## 4. Auth settings (dashboard)

**Authentication → Sign In / Providers → Email**

| Setting | Value |
| --- | --- |
| Enable Email provider | ON |
| Confirm email | OFF for v1 (Supabase's built-in mailer is heavily rate-limited). For production, connect a free SMTP provider (Brevo or Resend) under **Authentication → Emails → SMTP Settings**, then turn it ON. |
| Secure password change | ON |
| Require current password when updating | ON |
| Minimum password length | 8 |
| Password requirements | Letters and digits |

**Authentication → URL Configuration**

- **Site URL:** `http://localhost:3000` for now; change it to your Netlify URL in step 6.
- **Redirect URLs** (add all of these):
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/auth/callback?**`
  - `https://YOUR-SITE.netlify.app/auth/callback`
  - `https://YOUR-SITE.netlify.app/auth/callback?**`

**Authentication → Sign In / Providers**

- Leave **every provider except Email turned OFF** (Google, GitHub, Apple, …). The database refuses accounts from any other provider anyway (`PROVIDER_NOT_ALLOWED`).

**Authentication → Rate Limits**

- **Sign-ups and sign-ins** (per 5 min per IP): **300**. Logins go through the Netlify server, so Supabase sees one IP for all students. The app has its own per-user/per-IP limiter.

## 5. Run the app and make yourself admin

1. Run `npm install`, then `npm run dev`, and open <http://localhost:3000/signup>. Create your account.
2. **(dashboard)** In **SQL Editor**, run this with your username:

   ```sql
   update public.profiles set role = 'admin' where username = 'your_username';
   ```

3. Reload the app. An **Admin** link appears in the top bar.

Quick smoke test: **Study** shows the sample module; **Practice** starts a quiz; **Challenges** lists "Conditioning Sprint".

## 6. Netlify

1. <https://app.netlify.com> → **Add new site → Import from Git** → choose the repository. Build settings come from `netlify.toml`.
2. **Site configuration → Environment variables:**

   | Key | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service role key (mark as **secret**) |
   | `NEXT_PUBLIC_SITE_URL` | `https://YOUR-SITE.netlify.app` (no trailing slash) |
   | `APP_TIMEZONE` | `Asia/Manila` |

3. Deploy.
4. **(dashboard)** Set **Site URL** in **Authentication → URL Configuration** to your Netlify URL, and make sure the Netlify redirect URLs from step 4 use the real site name.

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
| You want to start over completely | Run `supabase/.bundle/fresh.sql` (deletes all data and accounts), then sign up and make yourself admin again. |
| "This email domain is not allowed" | Check **/admin/settings → Allowed email domains** (empty = anyone). |
| Email or reset link opens `/login?error=link` | The link expired or was opened in a different browser. Request a new one, and make sure your site's `/auth/callback` URLs are in the Supabase redirect list. |
| "Invalid username or password" right after sign-up | If **Confirm email** is ON, click the link in the email first. |

## Launch checklist

- [ ] Security Advisor shows no errors
- [ ] **Confirm email** decision made (SMTP connected if ON)
- [ ] Allowed email domains set in **/admin/settings** if outsiders should be blocked
- [ ] Production URLs in the Supabase redirect list
- [ ] GitHub secrets added; keep-alive and backup each ran once successfully
