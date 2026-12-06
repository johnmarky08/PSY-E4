# PSY E4

Next.js 16 + Supabase academic psychology portal where admins author modules and students read, practice and compete on them. Hosted on Netlify's free plan.

- **Setup (Supabase, Netlify, GitHub):** [SETUP.md](SETUP.md)
- **Security (OWASP Top 10 mapping):** [SECURITY.md](SECURITY.md)

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in Supabase and Gmail (reset email) values
npm run dev
```

## Layout

```
supabase/migrations/   SQL schema, RLS, functions (0001–0018, re-runnable)
supabase/seed.sql      the 10 PSY E4 default modules (generated from supabase/seed/; npm run db:seed)
supabase/seed/         module sources, pictures, and how to edit them (see its README)
supabase/wipe-content.sql  optional content wipe (keeps users); run setup.sql after it
supabase/reset.sql     optional full wipe (all data + accounts); run setup.sql after it
supabase/.bundle/setup.sql  the ONE file to run in the SQL Editor (npm run db:bundle): migrations + modules + default admin
supabase/tests/        database security regression checks (npm run test:db)
src/actions/           Server Actions (all writes)
src/lib/               auth guards, data loaders, content + quiz logic (pure, unit-tested), email (Nodemailer + Gmail)
src/components/        UI: module editor, reader, quiz, flashcards, admin, shared ui/ (Toaster, Dialog)
src/hooks/             client hooks (fullscreen surface, unsaved-changes guard)
src/app/               App Router pages (student app, admin, auth, API routes)
```

## Rules when changing the code

- Writes go through Server Actions in `src/actions/*`; reads go through `src/lib/data/*` with the cookie client, so RLS applies. Never import `src/lib/supabase/admin.ts` (service role) or `src/lib/email/*` outside server code.
- Never render HTML strings: module content is TipTap JSON rendered with `<RichText doc={...} />`.
- Pages call a guard first (`requireUserPage()` / `requireAdminPage()`), even when the layout does, because layouts and pages render in parallel. The guard is memoized per request.
- With `cacheComponents` on, anything that reads cookies or params sits inside `<Suspense>`.
- Keep pages fast: start independent queries together with `Promise.all`, and keep the app layout light (it runs on every page).
- In RLS policies, call helpers as `(select public.is_admin())` so they run once per query, not once per row.

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run test:db && npm run build
```
