# server — own backend (Hono + plain PostgreSQL)

A standalone API and database for the site, so it can run without Supabase. **Scope today: backend and database only.**
Nothing in `src/`, `functions/`, `.github/` or `supabase/` uses it yet; the browser still talks to Supabase.

Same shape as the Jarvis API: Node ≥ 20, ESM, plain JavaScript with JSDoc checked by `tsc`, `hono` + `@hono/node-server`,
`pg`, `zod`, `dotenv`, `node --test`. No native dependencies.

## Quick start

```sh
cp server/.env.example server/.env          # fill in PG* (or DATABASE_URL) and AUTH_SECRET
npm --prefix server install
node server/scripts/create-dev-db.js        # CREATE DATABASE gc_site_dev if missing (never drops anything)
npm --prefix server run migrate             # apply db/migrations/*.sql
npm --prefix server run migrate:status
npm --prefix server run seed                # optional: ZIP centroids + demo listings + blog posts
npm --prefix server start                   # http://localhost:8787
npm --prefix server run check               # typecheck + unit tests (no database needed)
```

The server refuses to start, naming the variable, when configuration is fatally wrong (`configProblems()` in `config.js`):
no `AUTH_SECRET` (or shorter than 32 chars) in production, no database credentials outside development, a bad `PORT`.
In development a missing `AUTH_SECRET` is replaced by a random one per process (sign-ins end on restart) and logged as a warning.

`dotenv` does not override variables already in the environment: a `PGDATABASE`/`DATABASE_URL` exported in your shell wins over `server/.env`.

## Layout

```
server/
  index.js            entry: configProblems() → refuse or start; graceful shutdown
  app.js              createApp({ store, dbReachable, config }) — routes, CORS, JSON errors
  config.js           env → config; configProblems() → { fatal, degraded }
  log.js              JSON-lines logger that drops secret-looking keys and masks token shapes
  store.js            every SQL statement the routes run (swap for a fake in tests)
  auth/password.js    scrypt hashing (node:crypto), parameters stored in the hash
  auth/tokens.js      random session tokens, HMAC'd before storage
  auth/middleware.js  sessionMiddleware → c.var.user; requireUser; requireAdmin
  routes/auth.js      /auth/signup, /auth/login, /auth/logout, /auth/me
  routes/public.js    /public/listings[/:slug], /public/posts[/:slug]
  db/pool.js          pg Pool, query(), tx(), asUser(), dbReachable(), closePool(), explainDbError()
  db/migrate.js       migrate / migrate --status
  db/seed.js          optional seed data
  db/migrations/      001 hand-written; 002–037 GENERATED from supabase/*.sql
  db/seeds/           001 ZIP centroids, 002 demo listings, 003 blog posts (GENERATED)
  scripts/            translate-supabase.js, rpc-inventory.js, create-dev-db.js
  docs/rpc-inventory.md   every RPC and table the code touches, with a suggested route — the roadmap
  test/unit/          node --test; routes via app.request() with an in-memory store
```

## Routes

| Route | Notes |
|---|---|
| `GET /health` | `{ ok, db: { ok, error? }, config: { fatal, degraded } }`; 503 when the DB is unreachable |
| `POST /auth/signup` | `{ email, password }` (password 8–200 chars) → 201 `{ user, token, expires_at }` + `gc_session` cookie; 409 if taken |
| `POST /auth/login` | same body → 200 or 401 "Wrong email or password." (same answer for unknown email; same scrypt cost too); 429 after 10 failures per email in 15 min (in-memory) |
| `POST /auth/logout` | deletes the session row and the cookie; idempotent |
| `GET /auth/me` | 401 signed out; `{ user, is_admin }` |
| `GET /admin/ping` | `requireAdmin` demo: 401 / 403 / 200 |
| `GET /public/listings` | `?state=&city=&limit=(1–200, 50)&offset=` — published only, ordered like `src/lib/directory.ts` |
| `GET /public/listings/:slug` | published only, else 404 |
| `GET /public/posts` | `slug,title,excerpt,cover_image,published_at,updated_at`, newest first, published only |
| `GET /public/posts/:slug` | published only, else 404 |

The token is accepted as `Authorization: Bearer <token>` or the `gc_session` HttpOnly cookie (SameSite=Lax, Secure in production).

## Decisions

### Sessions: a table, not signed tokens
`sessions` holds `HMAC-SHA256(AUTH_SECRET, token)`, never the token. Logout deletes the row, so revocation is real (a JWT copy
would stay valid until expiry). A leaked dump of the table cannot be replayed without the secret, and rotating `AUTH_SECRET`
signs everyone out. Cost: one indexed `UPDATE … RETURNING` per authenticated request.

Passwords: `scrypt` N=2^15, r=8, p=1, 16-byte salt, stored as `scrypt$N$r$p$salt$hash`; `needsRehash()` upgrades on sign-in if
the parameters are raised later.

### Auth and RLS: keep the policies, feed them `current_setting('app.*')`
Chosen over "drop RLS and move everything into the API" because 145 functions and 85 policies already encode the rules
(who can unlock a lead, what a contractor may change on a listing, `protect_listing_fields()` …). Rewriting them as JS would be
the riskiest part of the migration; keeping them means a port of most RPCs is one line.

- `auth.uid()` → `app.uid()` = `current_setting('app.user_id', true)::uuid`; `auth.role()` → `app.role()` (`app.role`);
  `auth.jwt()` → `app.jwt()` (`{sub, email, role}` — only `email` is read anywhere). `auth.users` → `public.users`.
  Rewritten mechanically by `scripts/translate-supabase.js`; nothing else in the SQL is changed.
- The API sets those per transaction with `asUser(user, fn)` (`db/pool.js`), using `set_config(…, true)` so nothing leaks to the
  next request on a pooled connection. Unset reads as NULL — the same thing Supabase's SQL editor looked like to these functions,
  so `protect_listing_fields()` etc. treat migrations and maintenance the way they always did.
- **The three Supabase roles are kept** (`anon`, `authenticated`, `service_role`, NOLOGIN). The SQL grants/revokes on them in
  ~500 statements and writes its policies `to anon, authenticated`; keeping them preserves column-level grants and function
  EXECUTE revokes exactly, with no hand-editing. `001` creates them if missing (needs CREATEROLE once per cluster; it fails with
  the exact `create role` lines to run as a superuser if it cannot).
- **Who enforces what today:** the API logs in as the owner of the tables, and RLS does not bind a table owner. So today
  **authorization is the API's job**: each route filters explicitly (e.g. `status = 'published'`), `requireAdmin` is the
  equivalent of `is_admin()`, and RPC bodies still raise "Admins only" / check `app.uid()` themselves.
- **To make Postgres enforce it as before**, call `asUser(user, fn, { enforceRls: true })`, which adds `SET LOCAL ROLE
  anon|authenticated|service_role`. That needs the API login to be a member of those roles — once, as a superuser:
  `grant anon, authenticated, service_role to <api_login>;`. *Not done on the dev machine* (the `baoskun` login has no
  CREATEROLE and is not a member), so `enforceRls` is wired but unexercised.

### Migration order
`002`–`035` follow `scripts/build-setup-sql.mjs` exactly (what `setup-all.sql` is built from), then `036_schema_hardening.sql`
("run LAST", `docs/launch-checklist.md`) and `037_lock_direct_inserts.sql` ("run last, after the CAPTCHA is live",
`supabase/README.md`). This backend is the launch target, so it starts locked: public forms write through the API, not tables.
Each file is applied once, in a transaction, and recorded in `schema_migrations`.

**Generated files must not be regenerated once applied anywhere real.** Until then, after a change in `supabase/`, run
`npm --prefix server run translate`, drop and re-create the dev database, and migrate. After that, new numbered files.

Not migrations, on purpose:
- `setup-all.sql` (generated concatenation), `update-2026-11-05.sql` (copy of files already included).
- `wipe-lead-data.sql`, `remove-permits-without-email.sql` — **destructive maintenance** (they delete data). Run by hand with
  `psql -f` if ever needed; they contain no `auth.*` references so they work unchanged.
- `seed-listings.sql`, `seed-blog-posts.sql` and the ZIP centroid data → `db/seeds/`, run with `npm run seed`.
  **`001_zip_centroids.sql` is reference data the lead router needs** (`route_lead` uses `zip_centroids`) — seed it on every real DB.

## Supabase features with no equivalent here (gaps, not faked)

| Feature | Where | What happens on plain Postgres | Needed next |
|---|---|---|---|
| Storage (`listing-images` bucket + 4 `storage.objects` policies) | `011_schema_profiles.sql`; `src/` uses `.storage` 4× | The DO block finds no `storage` schema, raises a NOTICE, creates nothing | An upload route (`/me/listings/:id/images`) writing to disk / S3 / R2 with the same rules (paid owner, 2 MB, JPEG/PNG/WebP) |
| `pg_net` (database calls a URL) | `queue_lead_notification()`, bookings, match-unclaimed | `create extension` fails inside its guard → NOTICE; the dynamic `net.http_post` is only tried when `notification_settings` has an endpoint, and its error is swallowed — rows still queue in `lead_notifications` etc. | A worker that polls `claim_*`/`finish_*` (already the "scheduled fallback" path) |
| `pg_cron` (`customer-messages` every 10 min) | `034_update_2026_12_08_reviews.sql` | Guarded → NOTICE, no schedule | Cron (GitHub Actions / system timer) calling `kick_customer_messages()` or `/api/notify/customers` |
| Supabase Auth: email confirmation, password reset (`resetPasswordForEmail` in `src/`), signup CAPTCHA (`captchaToken` ×10 in `src/`), OAuth/Google | — | `users.email_confirmed_at` exists but nothing sets it; no reset, no CAPTCHA check, no OAuth | Email sending + token tables; Turnstile check on `/auth/signup` |
| Existing Supabase accounts | `auth.users` | Not migrated. Their hashes are bcrypt; this server verifies scrypt only | Export users; either add bcrypt verification (pure-JS `bcryptjs`) with rehash-on-login, or force a reset |
| PostgREST (auto REST API, `notify pgrst`) | everywhere in `src/` | Removed; every `.from()`/`.rpc()` needs a route | `docs/rpc-inventory.md` |
| Realtime | not used (no `.channel(` in `src/`) | — | — |
| Data | — | **Schema only.** No production rows copied | `pg_dump --data-only` from Supabase once the cut-over plan exists |

## Tests

`npm test` runs `test/unit/*.test.js` with `node --test`, no database: config (`configProblems` failure directions), password
hashing and tokens, the session middleware and admin gate on a bare Hono app, and every route through
`createApp({ store: fakeStore() })` + `app.request()`.
