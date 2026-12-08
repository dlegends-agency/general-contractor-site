// Loads the real schema files into in-memory Postgres (PGlite) and checks review requests and customer campaigns: what completing a job
// queues, who is never written to, reminders, the stop link, campaign audiences and limits, and that one business cannot see another's.
// Run: npm i --no-save @electric-sql/pglite && node supabase/tests/reviews.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const db = new PGlite();
await db.exec(`
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('email', current_setting('request.jwt.claim.email', true)) $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
create schema net; create table net.calls (url text, headers jsonb, body jsonb);
create function net.http_post(url text, headers jsonb, body jsonb) returns bigint language sql as $$ insert into net.calls values (url, headers, body) returning 1::bigint $$;
`);
for (const f of ["schema.sql", "schema-blog-analytics.sql", "schema-contact.sql", "schema-directory.sql", "schema-discovery.sql", "schema-contractors.sql", "schema-permits.sql", "schema-bids.sql", "schema-opportunities.sql", "schema-profiles.sql", "schema-customers.sql", "schema-flow.sql", "schema-revamp.sql", "schema-myleads.sql", "schema-projects.sql", "update-2026-11-30-campaign.sql", "update-2026-12-08-reviews.sql"]) {
  try { await db.exec(read(f)); } catch (e) { throw new Error(`${f}: ${e.message}`); }
}
await db.exec(read("update-2026-12-08-reviews.sql")); // safe to run twice
await db.exec("grant usage on schema auth, public to authenticated; grant select, insert, update, delete on public.projects to authenticated; grant select on public.listing_owners, public.listings to authenticated");

const q = async (sql, p) => (await db.query(sql, p)).rows;
const as = async (user, fn) => {
  await db.query("select set_config('request.jwt.claim.role','authenticated',false), set_config('request.jwt.claim.sub',$1,false)", [user]);
  await db.exec("set role authenticated");
  try { return await fn(); } finally { await db.exec("reset role"); await db.query("select set_config('request.jwt.claim.role','',false), set_config('request.jwt.claim.sub','',false)"); }
};
const mkListing = async (name, paid = true) => {
  const id = (await q("insert into public.listings (slug,status,business_name,city,state) values ($1,'published',$2,'Austin','Texas') returning id", [name.toLowerCase().replace(/\W+/g, "-"), name]))[0].id;
  await q("update public.listings set plan=$2, google_place_id='ChIJabcdefghij' where id=$1", [id, paid ? "featured" : "free"]);
  const user = (await q("insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id", [`${name.split(" ")[0]}@x.com`]))[0].id;
  await q("insert into public.listing_owners (listing_id,user_id) values ($1,$2)", [id, user]);
  return { id, user };
};
const A = await mkListing("Acme Builders");
const B = await mkListing("Bravo Roofing");
const F = await mkListing("Free Fixers", false);
const job = async (L, email, phone, { consent = false, status = "in_progress" } = {}) =>
  (await as(L.user, () => q("insert into public.projects (listing_id,name,client_name,client_email,client_phone,sms_consent,status) values ($1,'Deck repair','Jane Doe',$2,$3,$4,$5) returning id", [L.id, email, phone, consent, status])))[0].id;
const complete = (L, id) => as(L.user, () => q("update public.projects set status='completed' where id=$1", [id]));
const messages = (where = "true") => q(`select kind, channel, recipient, status, send_at, token, id from public.customer_messages where ${where} order by created_at, kind desc, channel`);
const due = () => db.exec("update public.customer_messages set send_at = now() - interval '1 minute' where status = 'queued'");
const claim = (channels = "{email,sms}", listing = null) => q("select * from public.claim_customer_messages(25, $1, $2)", [channels, listing]);

// automatic requests are off until the business turns them on
await complete(A, await job(A, "off@x.com", null));
assert.equal((await messages()).length, 0, "nothing is sent unless switched on");

await as(A.user, () => q("insert into public.review_settings (listing_id, auto_request, use_email, use_sms) values ($1,true,true,true)", [A.id]));
const p1 = await job(A, " Jane@X.com ", "(512) 555-0100", { consent: true });
await complete(A, p1);
let rows = await messages();
assert.deepEqual(rows.map((r) => `${r.kind}/${r.channel}/${r.recipient}`).sort(), [
  "review_reminder/email/jane@x.com", "review_reminder/sms/+15125550100", "review_request/email/jane@x.com", "review_request/sms/+15125550100",
]);
assert.ok(rows.every((r) => new Date(r.send_at) > new Date()), "sent after the delay, not at once");
assert.equal((await claim()).length, 0, "nothing is due yet");

// no consent, no text message
await complete(A, await job(A, null, "512-555-0111"));
assert.equal((await messages("recipient='+15125550111'")).length, 0, "no text without consent");
// asked once in 90 days
await complete(A, await job(A, "jane@x.com", null));
assert.equal((await messages("recipient='jane@x.com' and kind='review_request'")).length, 1);
// reopening a job cancels what has not gone out
const p2 = await job(A, "reopen@x.com", null);
await complete(A, p2);
await as(A.user, () => q("update public.projects set status='in_progress' where id=$1", [p2]));
assert.ok((await messages("recipient='reopen@x.com'")).every((r) => r.status === "canceled"));

// sending: reminders wait for the first request, and stop once the link was opened
await due();
let claimed = await claim("{email}", A.id);
assert.deepEqual(claimed.map((c) => c.kind), ["review_request"], "only the request, only email");
assert.equal(claimed[0].business_name, "Acme Builders");
assert.match(claimed[0].reply_to, /^acme@x\.com$/i, "replies go to the business");
assert.equal((await claim("{email}")).length, 0, "a claimed message is not claimed twice");
await q("select public.finish_customer_messages($1)", [[claimed[0].id]]);
assert.equal((await q("select public.open_review_link($1) as place", [claimed[0].token]))[0].place, "ChIJabcdefghij");
assert.equal((await claim("{email}")).length, 0, "no reminder after the link was opened");
assert.equal((await messages("recipient='jane@x.com' and kind='review_reminder'"))[0].status, "skipped");

// a text refused because the person replied STOP opts them out for every business
claimed = await claim("{sms}");
await q("select public.finish_customer_messages('{}', '{}', $1)", [[claimed[0].id]]);
assert.equal((await q("select count(*)::int n from public.customer_optouts where listing_id is null and channel='sms'"))[0].n, 1);

// three failures and it stops trying
const p3 = await job(A, "bounce@x.com", null);
await complete(A, p3);
for (let i = 0; i < 3; i++) {
  await db.exec("update public.customer_messages set send_at = now() - interval '1 minute', claimed_at = null where recipient='bounce@x.com' and kind='review_request'");
  const [c] = await claim("{email}");
  await q("select public.finish_customer_messages('{}', $1)", [JSON.stringify({ [c.id]: "Resend 500" })]);
}
assert.equal((await messages("recipient='bounce@x.com' and kind='review_request'"))[0].status, "failed");

// free plan: nothing
await as(F.user, () => q("insert into public.review_settings (listing_id, auto_request) values ($1,true)", [F.id]));
const fp = await job(F, "free@x.com", null);
await complete(F, fp);
assert.equal((await messages("recipient='free@x.com'")).length, 0);
await assert.rejects(() => as(F.user, () => q("select public.request_review($1)", [fp])), /Featured plan/);
await assert.rejects(() => as(F.user, () => q("select public.send_customer_campaign('x','email','Hi','Hello')")), /Featured plan/);

// manual request goes at once; another business cannot ask for it
const p4 = await job(B, "manual@x.com", null, { status: "completed" });
await assert.rejects(() => as(A.user, () => q("select public.request_review($1)", [p4])), /not found/);
assert.equal((await as(B.user, () => q("select public.request_review($1) as n", [p4])))[0].n, 1);
assert.equal((await claim("{email}", B.id)).length, 1);

// campaigns: past customers only, once each, honoring opt-outs and the "months since" filter
const count = async (L, channel, months = 0) => (await as(L.user, () => q("select public.campaign_audience_count($1,$2) as n", [channel, months])))[0].n;
await job(A, "old@x.com", "512-555-0122", { consent: true, status: "completed" });
await db.exec("update public.projects set completed_at = now() - interval '8 months' where client_email='old@x.com'");
assert.equal(await count(A, "email"), 4, "off, jane, bounce and old; the reopened job is not completed");
assert.equal(await count(A, "email", 6), 1);
assert.equal(await count(A, "sms"), 1, "the STOP number and the unconsented one are left out");
const stop = (await messages("recipient='jane@x.com' and kind='review_request'"))[0].token;
assert.equal((await q("select public.unsubscribe_customer($1) as ok", [stop]))[0].ok, true);
assert.equal(await count(A, "email"), 3);
assert.equal(await count(B, "email"), 1, "only its own customers");

await assert.rejects(() => as(A.user, () => q("select public.send_customer_campaign('Spring','email','','Hello')")), /subject/);
await assert.rejects(() => as(A.user, () => q("select public.send_customer_campaign('Spring','sms',null,$1)", ["x".repeat(321)])), /320/);
assert.equal((await as(A.user, () => q("select public.send_customer_campaign('Spring','email','Hello {{first_name}}','Time for a check-up') as n")))[0].n, 3);
await assert.rejects(() => as(A.user, () => q("select public.send_customer_campaign('Again','email','Hi','Hello')")), /No customers/, "not twice in a week");
claimed = await claim("{email}", A.id);
assert.ok(claimed.some((c) => c.kind === "campaign" && c.subject === "Hello {{first_name}}" && c.body === "Time for a check-up"));

// privacy and cancelling
assert.equal((await as(B.user, () => q("select count(*)::int n from public.customer_messages where listing_id=$1", [A.id])))[0].n, 0);
assert.equal((await as(B.user, () => q("select count(*)::int n from public.customer_campaigns")))[0].n, 0);
const campaign = (await q("select id from public.customer_campaigns"))[0].id;
assert.equal((await as(B.user, () => q("select public.cancel_customer_messages($1) as n", [campaign])))[0].n, 0);
assert.equal((await as(A.user, () => q("select public.cancel_customer_messages($1) as n", [campaign])))[0].n, 3);
await assert.rejects(() => as(A.user, () => q("select * from public.claim_customer_messages(1,'{email}')")), /permission denied/);

// the timer calls the sender only when something is due
await q("insert into public.notification_settings (id, endpoint, secret) values (1,'https://site.test/api/notify/send','s') on conflict (id) do update set endpoint=excluded.endpoint, secret=excluded.secret");
await db.exec("delete from net.calls; update public.customer_messages set status='canceled' where status='queued'; select public.kick_customer_messages()");
assert.equal((await q("select count(*)::int n from net.calls"))[0].n, 0);
await db.exec("update public.customer_messages set status='queued', send_at=now() where recipient='manual@x.com'; select public.kick_customer_messages()");
assert.equal((await q("select url from net.calls"))[0].url, "https://site.test/api/notify/customers");

console.log("review request and campaign tests passed");
