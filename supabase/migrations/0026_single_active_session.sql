-- 0026 -- one active session per account
-- Signing in records the new session here and revokes the account's other
-- sessions; the app then rejects any session whose JWT session_id differs, so an
-- older device is signed out with a notice. Null means "not claimed yet" (e.g.
-- sessions that existed before this migration) and is allowed until the next sign-in.
--
-- Written only by the service role from the sign-in flows. It is deliberately NOT
-- in the authenticated role's column update grant: a replaced device must never be
-- able to claim the account back without signing in again.
alter table public.profiles
  add column if not exists active_session_id uuid;
