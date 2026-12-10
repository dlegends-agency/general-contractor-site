-- 001: accounts, sessions, and the stand-ins for Supabase's auth schema.
--
-- Everything after this file is the Supabase SQL (supabase/*.sql) replayed in its
-- documented order, with four mechanical rewrites (see scripts/translate-supabase.js):
--   auth.users  -> public.users      (this file)
--   auth.uid()  -> app.uid()         (this file)
--   auth.jwt()  -> app.jwt()         (this file)
--   auth.role() -> app.role()        (this file)
--
-- HOW "WHO IS CALLING" REACHES THE DATABASE
-- Under Supabase, PostgREST put the caller's JWT into the transaction and
-- auth.uid() read it. Here the API does the same with transaction-local settings
-- (db/pool.js asUser()):
--   select set_config('app.user_id', '<uuid>', true),
--          set_config('app.user_email', '<email>', true),
--          set_config('app.role', 'anon' | 'authenticated' | 'service_role', true);
-- Unset (the API's own maintenance work, migrations, psql) reads as NULL, which is
-- exactly what Supabase's SQL editor looked like to these functions.

-- 1. Accounts --------------------------------------------------------------------
-- Only the columns the schema actually reads from auth.users (id, email,
-- email_confirmed_at, last_sign_in_at) plus what the API needs to sign people in.
create table if not exists public.users (
  id                  uuid primary key default gen_random_uuid(),
  email               text not null check (email = lower(btrim(email)) and email like '%_@_%'),
  password_hash       text,
  email_confirmed_at  timestamptz,
  last_sign_in_at     timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
-- Emails are stored lower-cased (the check above), so a plain unique index is the
-- case-insensitive one; the functional index keeps `lower(email) = ...` lookups in
-- the ported SQL fast too.
create unique index if not exists users_email_key on public.users (email);
create index if not exists users_email_lower_idx on public.users (lower(email));

-- 2. Sessions --------------------------------------------------------------------
-- The API hands out a random token and keeps only an HMAC of it, so a copy of this
-- table cannot be replayed as sign-ins. Logout deletes the row: revocation is real.
create table if not exists public.sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.users (id) on delete cascade,
  token_hash    text not null unique,
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null,
  last_seen_at  timestamptz not null default now(),
  user_agent    text check (char_length(user_agent) <= 400)
);
create index if not exists sessions_user_idx on public.sessions (user_id);
create index if not exists sessions_expires_idx on public.sessions (expires_at);

-- 3. The caller, as the database sees it -----------------------------------------
create schema if not exists app;

create or replace function app.uid()
returns uuid
language sql stable
as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

create or replace function app.role()
returns text
language sql stable
as $$ select nullif(current_setting('app.role', true), '') $$;

-- Only the 'email' claim is read anywhere in the schema; sub and role are included
-- so code written against the Supabase JWT shape keeps working.
create or replace function app.jwt()
returns jsonb
language sql stable
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'sub',   nullif(current_setting('app.user_id', true), ''),
    'email', nullif(current_setting('app.user_email', true), ''),
    'role',  nullif(current_setting('app.role', true), '')
  ))
$$;

-- 4. The three API roles ---------------------------------------------------------
-- The Supabase SQL grants and revokes on anon / authenticated / service_role in
-- some 500 statements, and its RLS policies are written `to anon, authenticated`.
-- Keeping the roles (NOLOGIN, owning nothing) keeps every one of those statements
-- meaningful instead of hand-editing them, and lets the API switch into a role
-- with SET LOCAL ROLE to have Postgres enforce the same rules the browser had.
-- Roles are cluster-wide; creating them needs CREATEROLE, once per cluster.
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = r) then
      begin
        execute format('create role %I nologin', r);
      exception when insufficient_privilege then
        raise exception 'Role "%" does not exist and this login cannot create it. Run once as a superuser: create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;', r;
      end;
    end if;
  end loop;
end $$;

grant usage on schema app to anon, authenticated, service_role;
grant execute on all functions in schema app to anon, authenticated, service_role;

-- The browser never reads these two tables; only the API's own login does.
alter table public.users enable row level security;
alter table public.sessions enable row level security;
revoke all on public.users, public.sessions from public;

-- 5. What setup-all.sql did first ------------------------------------------------
-- Every later file was written for a project where the three roles could use new
-- objects by default, and takes access away where it must (RLS plus revoke).
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
