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
supabase/seed.sql      starter labels, sample module and challenge
supabase/reset.sql     wipe script used by the fresh bundle (npm run db:bundle)
supabase/tests/        database security regression checks (npm run test:db)
src/actions/           Server Actions (all writes)
src/lib/               auth guards, data loaders, content + quiz logic (pure, unit-tested)
src/components/        RichText renderer, editor, test-UI helpers
src/app/               bare TEST UI pages at the spec's routes (to be restyled)
```

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run test:db && npm run build
```
