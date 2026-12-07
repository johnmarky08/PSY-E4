-- 0011 -- rate limiting and audit log (OWASP A07 / A09 hardening, not in the original spec)

-- ---------------------------------------------------------------------------
-- Rate limiting. Logins go through Netlify functions, so Supabase Auth sees
-- the server's IP for every user and its per-IP limits are useless for those
-- calls. The app counts attempts here per client IP and per identifier.
-- Keys are SHA-256 hashes (computed in the app), never raw IPs or emails.
-- ---------------------------------------------------------------------------
create table if not exists private.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         int not null default 0,
  primary key (key, window_start)
);
create index if not exists rate_limits_window_idx on private.rate_limits (window_start);
-- Defense in depth: the private schema is not exposed by the API and anon/authenticated
-- have no grants, but enable RLS anyway (no policies = no access for API roles).
-- service_role bypasses RLS and the SECURITY DEFINER functions below run as the owner.
alter table private.rate_limits enable row level security;

-- Returns true when the call is allowed, false when the limit is exceeded.
-- Fixed window; every call (allowed or not) counts.
create or replace function public.rate_limit_hit(p_key text, p_limit int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  win   timestamptz;
  total int;
begin
  if p_key is null or char_length(p_key) > 200 or p_limit < 1 or p_window_seconds < 1 then
    raise exception 'INVALID_RATE_LIMIT';
  end if;
  win := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into private.rate_limits as r (key, window_start, hits)
  values (p_key, win, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into total;

  -- Opportunistic cleanup (~1% of calls), so no paid cron is needed.
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;

  return total <= p_limit;
end $$;

-- Clear an identifier's counter after a successful login.
create or replace function public.rate_limit_reset(p_key text)
returns void language sql security definer set search_path = '' as $$
  delete from private.rate_limits where key = p_key;
$$;

revoke execute on function public.rate_limit_hit(text, int, int), public.rate_limit_reset(text)
  from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, int, int), public.rate_limit_reset(text)
  to service_role;
grant usage on schema private to service_role;
grant all on private.rate_limits to service_role;

-- ---------------------------------------------------------------------------
-- Audit log: security-relevant events (admin actions, account deletion,
-- password changes, rate-limit lockouts). Written by the service role only;
-- admins can read it.
-- ---------------------------------------------------------------------------
create table if not exists public.audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references auth.users (id) on delete set null,
  action     text not null check (char_length(action) between 1 and 60),
  target     text check (char_length(target) <= 200),
  details    jsonb not null default '{}',
  ip_hash    text,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);
create index if not exists audit_log_actor_idx   on public.audit_log (actor_id, created_at desc);

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
grant all on public.audit_log to service_role;          -- server writes audit events
grant usage, select on all sequences in schema public to service_role;
drop policy if exists audit_log_admin_read on public.audit_log;
create policy audit_log_admin_read on public.audit_log for select to authenticated
  using ((select public.is_admin()));
