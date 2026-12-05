# PSY E4

Next.js 16 + Supabase academic psychology portal where admins author modules and students read, practice and compete on them. Hosted on Netlify's free plan.

- **Setup (Supabase, Netlify, GitHub):** [docs/SETUP.md](docs/SETUP.md)
- **Backend guide for the frontend team:** [docs/BACKEND.md](docs/BACKEND.md)
- **Security (OWASP Top 10 mapping):** [SECURITY.md](SECURITY.md)

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in Supabase values
npm run dev
```

## Layout

```
supabase/migrations/   SQL schema, RLS, functions (0001–0013, re-runnable)
supabase/seed.sql      the 10 PSY E4 default modules (generated from supabase/seed/; npm run db:seed)
supabase/seed/         module sources, pictures, and how to edit them (see its README)
supabase/wipe-content.sql  content wipe used by replace-modules.sql (keeps users)
supabase/reset.sql     wipe script used by the fresh bundle (npm run db:bundle)
supabase/tests/        database security regression checks (npm run test:db)
src/actions/           Server Actions (all writes)
src/lib/               auth guards, data loaders, content + quiz logic (pure, unit-tested)
src/components/        UI: module editor, reader, quiz, flashcards, admin, shared ui/ (Toaster, Dialog)
src/hooks/             client hooks (fullscreen surface, unsaved-changes guard)
src/app/               App Router pages (student app, admin, auth, API routes)
```

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run test:db && npm run build
```
