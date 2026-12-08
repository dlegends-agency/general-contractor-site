// Runs the whole database (supabase/setup-all.sql) in in-memory Postgres (PGlite) and checks that permits and government bids reach
// contractors by the trades on their listing, as well as by area.
// Run: npm i --no-save @electric-sql/pglite && node supabase/tests/leadtrades.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { LEAD_TRADES } from "../../scripts/lead-trades.mjs";

const db = new PGlite();
await db.exec(`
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
insert into auth.users (email, email_confirmed_at) values ('team@digitallegendsagency.com', now());
`);
const sql = readFileSync(new URL("../setup-all.sql", import.meta.url), "utf8");
await db.exec(sql);

const q = async (text, params) => (await db.query(text, params)).rows;
const as = async (user, fn) => {
  await q("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', 'authenticated', false)", [user]);
  await db.exec("set role authenticated");
  try { return await fn(); } finally { await db.exec("reset role"); await q("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', '', false)"); }
};

let n = 0;
const business = async (name, services, description = null) => {
  const slug = `b${++n}`;
  const [l] = await q("insert into public.listings (slug,status,business_name,city,state,postal_code,services,description) values ($1,'published',$2,'Austin','Texas','78701',$3,$4) returning id", [slug, name, services, description]);
  const [u] = await q("insert into auth.users (email) values ($1) returning id", [`${slug}@x.com`]);
  await q("insert into public.listing_owners (listing_id,user_id) values ($1,$2)", [l.id, u.id]);
  return { id: l.id, user: u.id };
};
const trades = async (b) => (await q("select public.lead_trades($1) t", [b.id]))[0].t.sort();
const sorted = (...t) => t.sort();

// ---- the services a contractor can tick, and the trades each one brings ----
const SERVICES = {
  "Home Remodeling": ["General construction", "Windows & Doors"],
  "Kitchen & Bathroom": ["General construction"],
  "Additions & New Builds": ["General construction", "Foundation & Concrete", "Demolition"],
  "Roofing": ["Roofing"],
  "Plumbing": ["Plumbing", "Irrigation & Landscaping"],
  "Electrical": ["Electrical", "Solar"],
  "Heating & Cooling": ["HVAC"],
  "Painting & Flooring": ["Painting & Flooring", "General construction"],
};
for (const [service, want] of Object.entries(SERVICES)) assert.deepEqual(await trades(await business("Acme", [service])), sorted(...want), service);
assert.deepEqual(await trades(await business("Acme", ["Fence installation", "Pool cleaning"])), sorted("Fence & Walls", "Pool & Spa"), "services written in other words");
assert.deepEqual(await trades(await business("Lone Star Roofing", [])), ["Roofing"], "no services: the business name");
assert.deepEqual(await trades(await business("Acme", [], "We repair furnaces.")), ["HVAC"], "or the description");
assert.deepEqual(await trades(await business("Acme", [])), sorted(...LEAD_TRADES), "nothing to go on: every trade");
assert.deepEqual(await trades(await business("Joe's Plumbing", ["General Contracting"])), sorted("General construction", "Plumbing", "Irrigation & Landscaping"), "the import's placeholder service does not hide the name");

// ---- leads reach by trade ----
const people = JSON.stringify([{ role: "Contractor", company: "C", name: "N", phone: "(512) 000-0000", email: "n@c.com" }]);
const permit = async (trade) => (await q("insert into public.public_permits (source, source_id, city, zip, trade, summary, people) values ('austin',$1,'Austin','78701',$1,$1,$2::jsonb) returning id", [trade, people]))[0].id;
const roofPermit = await permit("Roofing");
const hvacPermit = await permit("HVAC");
await permit("Electrical");
const bid = async (title, list) => (await q("insert into public.gov_bids (notice_id, title, notice_type, summary, city, state, zip, trades) values ($1,$1,'Solicitation','s','Austin','TX','78701',$2) returning id", [title, list]))[0].id;
const roofBid = await bid("Roof", ["Roofing", "General construction"]);
await bid("Chiller", ["HVAC"]);

const roofer = await business("Roofer", ["Roofing"]);
const mine = (b, fn) => as(b.user, async () => (await q(`select * from public.${fn}()`)));
assert.deepEqual((await mine(roofer, "my_permits")).map((p) => p.trade), ["Roofing"]);
assert.deepEqual((await mine(roofer, "my_bids")).map((b) => [b.title, b.trades]), [["Roof", ["Roofing", "General construction"]]]);
const reaches = async (kind, item, b) => (await q("select public.opportunity_reaches($1,$2,$3) ok", [kind, item, b.id]))[0].ok;
assert.equal(await reaches("permit", roofPermit, roofer), true);
assert.equal(await reaches("permit", hvacPermit, roofer), false, "another trade's lead cannot be bought");
assert.equal(await reaches("bid", roofBid, roofer), true);

// ---- a lead that was paid for stays after the services change ----
assert.equal((await q("select public.unlock_opportunity('permit',$1,$2,500,'cs_1') ok", [roofPermit, roofer.id]))[0].ok, true);
await q("update public.listings set services = '{Heating & Cooling}' where id = $1", [roofer.id]);
assert.deepEqual((await mine(roofer, "my_permits")).map((p) => [p.trade, p.unlocked]), [["Roofing", true], ["HVAC", false]]);
assert.equal(await reaches("permit", roofPermit, roofer), true);

// ---- the daily summary and the admin's views follow the same rule ----
await q("select public.queue_opportunity_digests()");
const [digest] = await q("select permits, bids from public.opportunity_digests where listing_id = $1", [roofer.id]);
assert.deepEqual([digest.permits, digest.bids], [1, 1], "one HVAC permit and one HVAC bid");
const [admin] = await q("select id from auth.users where email = 'team@digitallegendsagency.com'");
const seen = await as(admin.id, () => q("select title from public.admin_listing_opportunities($1)", [roofer.id]));
assert.deepEqual(seen.map((x) => x.title).sort(), ["Chiller", "HVAC"]);
const electrician = await business("Sparky", ["Electrical"]);
const matched = await as(admin.id, () => q("select id from public.admin_opportunity_matches('permit',$1) where source = 'listing'", [roofPermit]));
assert.ok(!matched.some((x) => x.id === electrician.id), "an electrician is not matched to a roofing permit");

// ---- only the database itself works out trades, and running the whole setup again keeps every lead ----
await assert.rejects(() => as(roofer.user, () => q("select public.lead_trades($1)", [roofer.id])), /permission denied/);
await db.exec(sql);
assert.equal((await q("select count(*)::int n from public.public_permits"))[0].n, 3);
assert.deepEqual((await mine(electrician, "my_permits")).map((p) => p.trade), ["Electrical"], "the trade rule is still in place after a second run");

console.log("lead trades SQL: all checks passed");
