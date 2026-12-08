// Runs supabase/setup-all.sql twice in in-memory Postgres (PGlite), then walks the three dashboards' main paths:
// an admin, a customer who sends a request, and a contractor who receives it.
// Run: npm i --no-save @electric-sql/pglite && node supabase/tests/setup-all.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const STUB = `
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz, last_sign_in_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('email', current_setting('request.jwt.claim.email', true)) $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
create schema net; create table net.calls (url text, headers jsonb, body jsonb);
create function net.http_post(url text, headers jsonb, body jsonb) returns bigint language sql as $$ insert into net.calls values (url, headers, body) returning 1::bigint $$;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
insert into auth.users (email, email_confirmed_at) values ('team@digitallegendsagency.com', now()), ('customer@example.test', now()), ('builder@example.test', now());
`;
const AUTOMATIC_ACCESS = `
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`;

const sql = readFileSync(new URL("../setup-all.sql", import.meta.url), "utf8");
// A project that does not grant access to new tables by itself, where the setup (without its access block) has already been run once.
const withoutAccess = sql.replace(/-- Access for the website[\s\S]*?(?=\n\n-- =+\n-- schema\.sql)/, "");
assert.notEqual(withoutAccess, sql, "the access block was found");
const db = new PGlite();
await db.exec(STUB);
await db.exec(withoutAccess);
await db.exec(sql); // the fix: run the whole file again
await db.exec(sql);

// It must end with exactly the access the files were written (and security tested) for: nothing missing, nothing extra.
const access = async (d) => (await d.query(`
  select r.role || ' ' || p.priv || ' ' || c.relname || '.' || a.attname as a from pg_class c join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped,
    (values ('anon'), ('authenticated'), ('service_role')) r(role), (values ('select'), ('insert'), ('update')) p(priv)
   where n.nspname = 'public' and c.relkind in ('r', 'v') and has_column_privilege(r.role, c.oid, a.attnum, p.priv)
  union all
  select r.role || ' delete ' || c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace,
    (values ('anon'), ('authenticated'), ('service_role')) r(role)
   where n.nspname = 'public' and c.relkind in ('r', 'v') and has_table_privilege(r.role, c.oid, 'delete')
  union all
  select r.role || ' execute ' || f.oid::regprocedure::text from pg_proc f join pg_namespace n on n.oid = f.pronamespace,
    (values ('anon'), ('authenticated'), ('service_role')) r(role)
   where n.nspname = 'public' and has_function_privilege(r.role, f.oid, 'execute')
  order by 1`)).rows.map((x) => x.a);
const reference = new PGlite();
await reference.exec(STUB + AUTOMATIC_ACCESS);
await reference.exec(withoutAccess);
const [got, want] = [new Set(await access(db)), new Set(await access(reference))];
assert.deepEqual({ extra: [...got].filter((x) => !want.has(x)), missing: [...want].filter((x) => !got.has(x)) }, { extra: [], missing: [] });

const q = async (text, params) => (await db.query(text, params)).rows;
const id = async (email) => (await q("select id from auth.users where email = $1", [email]))[0].id;
const [admin, customer, builder] = [await id("team@digitallegendsagency.com"), await id("customer@example.test"), await id("builder@example.test")];
const as = async (user, role = "authenticated") => {
  await db.exec("reset role");
  await q("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', $2, false)", [user ?? "", role]);
  await db.exec(`set role ${role}`);
};

// Admin sign-in works as soon as the file has run.
await as(admin);
assert.equal((await q("select role from public.admin_users where user_id = auth.uid()"))[0].role, "super_admin");

// A contractor's business, approved by the admin.
const [listing] = await q(`insert into public.listings (slug, business_name, city, state, postal_code, status, phone) values ('demo-builders', 'Demo Builders', 'Austin', 'TX', '78701', 'published', '5125550100') returning id`);
await q("insert into public.listing_owners (listing_id, user_id) values ($1, $2)", [listing.id, builder]);

// A signed-in customer sends a request with one of the site's job types.
await as(customer);
await q(`insert into public.leads (customer_id, issue, urgency, country, state, city, postal_code, street, first_name, last_name, phone, email, contact_method, property_type, property_status, referral_acknowledgment)
  values (auth.uid(), 'Kitchen or Bathroom, Roofing', 'This week', 'US', 'TX', 'Austin', '78701', '1 Test St', 'Cam', 'Customer', '5125550111', 'customer@example.test', 'Phone', 'House', 'Owner', true)`);
assert.equal((await q("select * from public.my_requests()")).length, 1, "customer sees the request");

// The contractor receives it.
await as(builder);
assert.equal((await q("select * from public.my_leads()")).length, 1, "contractor receives the request");
await q("select * from public.my_permits()");
await q("select * from public.my_bids()");

// Admin overview and team.
await as(admin);
assert.equal((await q("select * from public.leads")).length, 1);
assert.equal((await q("select * from public.admin_team()")).length, 1);
await q("select * from public.admin_flow_health()");

// Signed-out visitors can load the directory and blog.
await as(null, "anon");
assert.equal((await q("select * from public.listings")).length, 1, "visitors see the directory");
await q("select * from public.posts");

// Strangers read no requests.
await as(null, "anon");
await assert.rejects(q("select * from public.my_leads()"));
assert.equal((await q("select * from public.leads")).length, 0);

console.log("setup-all.sql: access matches on a locked-down project; admin, customer and contractor paths pass.");
