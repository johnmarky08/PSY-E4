# PSY E4 security notes (OWASP Top 10:2025)

No system is "invulnerable". This document lists what defends against each OWASP Top 10 category, and the residual risks we accepted. `npm run test:db` checks most database controls (114 checks), and CI runs it on every push.

## A01 Broken Access Control

- **RLS is enabled on every table.** Signing in is optional (guest mode, migration 0006), so the anon role can **read published content only**: published, non-trashed modules and their sections, key terms (reading columns only, never `accepted_answers` / `hidden_types`), editor flashcards, labels and running challenges. It cannot read drafts, manual questions (they hold answers), attempts, progress, profiles, settings or site themes, and it can't write anything. Guests' progress is kept in their browser, never on the server. Policies use `is_admin()` / `is_active_user()` from the database, never JWT claims, so role changes apply on the next request. Policies call them as `(select public.is_admin())` so they run once per query, not once per row (migration 0006); the access rules are the same.
- Column-level grants: students can update only `username, display_name, course, year_level, section` of their own profile. They cannot change `role`, `is_active`, `onboarded` or `avatar_url`.
- Quiz rows (`quiz_attempts`, `quiz_attempt_items`) have **no** insert/update grants for API roles. Only service-role SQL functions write them, after the server re-reads ownership.
- **Answers are never sent before grading.** Items are invisible through the API while an attempt is in progress. A challenge's answer key becomes readable by its owner once their attempt is finished (`attempt_items_visible()`), so students can review their mistakes right after submitting. Answers given are final: the server rejects a second answer to the same item.
- **Guest quizzes** are generated on the server like an account's, but not stored. The browser receives the prompts and an answer key sealed with AES-256-GCM (`src/lib/guest/seal.ts`); the server opens it to grade each answer. A tampered or foreign token fails authentication. Like an account, a guest sees the challenge answer key once the run is finished, and guest runs are never ranked or imported into an account.
- **Leaderboards** stay closed to the anon role. The server reads them for guests with the service role and returns only the top 5, with names masked to initials (`J*** M***`) and no user ids.
- IDOR: every action re-reads rows with `user_id = caller` and never trusts ids or scores from the client. Admin pages 404 for non-admins, and every admin action calls `requireAdmin()`.
- Storage: users can only write in their own `avatars/{uid}/` folder; only admins can write `module-images`. No SELECT policies, so files can't be listed. Uploaded original documents (`module-originals`) are in a **private** bucket that only admins can write; readers get short-lived signed URLs (for guests the server signs them, only for published modules). Every bucket restricts object names by pattern, MIME type and size.
- Deactivated users fail every RLS check and are **banned in Auth**, which kills their refresh tokens.
- Open redirects: `?next=` is filtered by `safeNextPath()` (relative paths only).

## A02 Security Misconfiguration

- Security headers on every response: strict CSP (`frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, restricted `connect-src`/`img-src`/`form-action`), HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP. `X-Powered-By` is removed.
- Secrets: only `NEXT_PUBLIC_*` values reach the browser. The service-role key and the Gmail App Password (`GMAIL_APP_PASSWORD`) are read only in `server-only` modules.
- Every `security definer` function sets `search_path`. Extensions live in the `extensions` schema. Internal tables live in a `private` schema that the API does not expose.
- Server Action body limit: 32 MB, sized for document imports (originals are capped at 30 MB). Every action still validates and size-checks its input (`sanitizeDoc` node limits, 1 MB per section, 200,000 characters per module).

## A03 Software Supply Chain Failures

- Exact pinned versions plus `package-lock.json`. CI runs `npm audit --audit-level=high`. Dependabot is configured weekly.
- The image-compression worker is **self-hosted** (`public/vendor`) instead of loaded from a CDN.
- No third-party scripts on the page.

## A04 Cryptographic Failures

- Passwords and sessions are handled by Supabase Auth (bcrypt, rotating refresh tokens). HTTPS everywhere (HSTS, `upgrade-insecure-requests`). Cookies are `Secure` in production and `SameSite=Lax`.
- Rate-limit keys and audit IPs are stored as salted SHA-256 hashes, never raw IPs or emails.
- Guest quiz answer keys are sealed with AES-256-GCM. The key is `GUEST_QUIZ_SECRET`, or one derived (HKDF) from the service-role key when that isn't set.
- Backups are encrypted with AES-256 (gpg) before they leave the CI runner.

## A05 Injection

- No SQL string building: PostgREST parameterizes every query, and SQL functions use typed parameters. The only filter string (`.or(...)` in `tryClaim`, used by `claimEditLock` and `heartbeat`) contains a server-verified UUID and a server-generated timestamp.
- XSS: module content is TipTap JSON, validated against a **strict whitelist** (`sanitizeDoc`) on save and rendered as React elements (never `dangerouslySetInnerHTML`). Links are allowed only in footers, and only `http(s)`/`mailto`. Search snippets are split into elements, not injected as HTML. Imported original documents are shown with scripts and event handlers stripped, inside `<iframe sandbox="">` (no scripts, no same-origin access).
- zod validates every Server Action input. Lengths are also capped by DB `check` constraints.

## A06 Insecure Design

- Scores are computed **only in SQL** (`finalize_attempt`). Challenge deadlines are enforced on the server (time limit + 5 s grace). The first answer is final, enforced with row locks. Challenge configuration is read from the database, never from the client.
- One open attempt per challenge; the weekly flag is protected by a unique index.
- The last active admin can't be demoted, deactivated or deleted (DB trigger with row locking).
- Optimistic concurrency and edit locks prevent silent overwrites of module content.

## A07 Authentication Failures

- **Rate limiting** in Postgres (migration 0011): sign-in per IP and per identifier, sign-up, password reset, username checks, re-authentication, attempt starts, answers, guest quiz starts and answers (per IP), importing guest progress, and admin user operations. The per-IP limits are sized for a whole class behind one campus IP (e.g. 300 sign-ins per 5 min); password guessing is stopped by the per-account limit (8 tries per account per 15 min).
- Pages verify the session JWT signature with `getClaims()` (forged or expired tokens fail) and re-read `role` / `is_active` from the database on every request.
- **One device per account** (migration 0002). Every sign-in records its session as `profiles.active_session_id` (service role only, never user-writable) and revokes the account's other sessions. A request whose JWT `session_id` differs is rejected on the spot; that device is signed out locally and told the account was signed in elsewhere. Sign-out is local only, so a replaced device can't sign out the newer one.
- The default admin account is created by `setup.sql` from `DEFAULT_ADMIN_*` in `.env` (never committed). `setup.sql` therefore contains that password and is git-ignored; change the password after the first sign-in.
- Same generic error for every failed login, and unknown usernames still hit Auth (to resist timing-based enumeration). Sign-up and reset never reveal whether an email exists.
- Password policy: at least 8 characters, with a letter and a digit (app and Supabase settings).
- Password change needs the current password. Reset only works from a recovery link used in the last 15 minutes. Account deletion needs the password.
- Reset emails are sent by the app (Nodemailer over Gmail SMTP); Supabase only issues the single-use, 1-hour token (`auth.admin.generateLink`). The link carries only a token hash, which `/auth/confirm` verifies server-side with `verifyOtp`; the redirect after it is limited to same-site paths. User-supplied values in the email (display name, link) are HTML-escaped.
- Reserved usernames (admin, support…) are blocked in the app **and** in the database.
- Email + password is the only sign-in method. The sign-up trigger rejects every other provider (`PROVIDER_NOT_ALLOWED`), so OAuth switched on by mistake can't create accounts. `form-action` in the CSP is `'self'` only.

## A08 Software or Data Integrity Failures

- Database changes go only through versioned migrations. The atomic RPCs (`save_module_content`, `create_attempt`, `record_answer`, `finalize_attempt`) can't leave half-written state.
- Server Actions are protected against CSRF by Next.js's Origin check. The two POST route handlers check `Origin` themselves.

## A09 Security Logging & Alerting Failures

- `audit_log` records role changes, deactivations, deletions, password changes and resets, setting changes, module trash/purge, challenge changes and rate-limit lockouts. Admins can read it at `/admin/audit`.
- Unexpected server errors are logged server-side with the action name (Netlify function logs / Vercel runtime logs). Users see only a generic message.

## A10 Mishandling of Exceptional Conditions

- Every action is wrapped in `runAction()`. Errors become typed codes, and database details are never returned to the client.
- The auth-related rate limiter **fails closed** if the database can't be reached.
- Stale attempts are finalized or expired automatically. Audit logging never breaks the action that triggered it.

## Accepted residual risks

- CSP allows `'unsafe-inline'` scripts (required by Next.js unless every page is rendered per request with a nonce, which costs serverless compute on Netlify / Vercel). This is mitigated because no user-controlled HTML is ever rendered.
- Supabase session cookies are readable by JavaScript, because the browser client needs them for Storage uploads. The CSP and the HTML-free rendering mitigate this.
- Anyone, signed in or not, can read published modules and the enabled key terms of published modules (sentences and definitions), the same text the module shows. Drafts, answers and student data stay private.
- Guest scores are computed by the server, but a guest can replay their own sealed key, so guest results are only as trustworthy as an unranked practice run. They never reach the leaderboard.
- Guests can see the top 5 of each leaderboard (initials and profile pictures, scores and times). Signed-in students see each player's name and @username.
- A challenge's answer key is shown to each student as soon as their attempt is finished, so a student who has played can pass answers to classmates who haven't yet. Questions are drawn and shuffled per attempt, which limits but doesn't stop this.
- Public buckets: anyone with an image's exact (random UUID) URL can open it, including images in drafts.
- Per-IP rate limits trust the host's edge header: `x-vercel-forwarded-for` / `x-real-ip` on Vercel (detected by its `VERCEL` runtime variable; the Netlify header is ignored there because Vercel passes it through from clients) and `x-nf-client-connection-ip` on Netlify. On other hosts the code falls back to `X-Real-IP` / `X-Forwarded-For`, which clients can forge; per-identifier limits still apply, but set up a trusted IP header before hosting elsewhere (`src/lib/security/request.ts`).
- Supabase Auth sees the Netlify or Vercel server IP for server-side logins. The app's own limiter covers this, but raise the Supabase per-IP limits as described in `SETUP.md`.
- Pages verify the JWT locally instead of asking the Auth server each time, so a session revoked only in Auth would keep working until its access token expires (at most 1 hour, `jwt_expiry`). The app closes the common cases itself: a sign-in on another device is rejected immediately (the `active_session_id` check), and deactivation applies immediately (the database check; deactivated users are also banned in Auth). Browser-side reads with the old token (Storage uploads, progress reads) can still work for up to 30 seconds, until the session watcher signs that device out.
- Per-IP limits are generous so a class on one shared IP is not locked out; one machine can therefore try more accounts per window, each still capped by the per-account limit.
