// Every route through createApp() with app.request(): fake store, fake health
// check, no Postgres.

import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../../app.js";
import { config } from "../../config.js";
import { resetLoginLimiter } from "../../routes/auth.js";
import { fakeStore } from "./_fakeStore.js";

const testConfig = {
    ...config,
    env: "test",
    corsOrigins: ["http://localhost:3100"],
    auth: { ...config.auth, secret: "t".repeat(64), secretConfigured: true },
};

const listings = [
    { slug: "acme-hvac", status: "published", business_name: "Acme HVAC", state: "TX", city: "Austin" },
    { slug: "cool-air", status: "published", business_name: "Cool Air", state: "TX", city: "Dallas" },
    { slug: "secret-co", status: "pending", business_name: "Secret Co", state: "TX", city: "Austin" },
];
const posts = [
    { slug: "hello-world", status: "published", title: "Hello" },
    { slug: "draft-post", status: "draft", title: "Draft" },
];

async function make(dbOk = true) {
    resetLoginLimiter();
    const store = fakeStore({ listings, posts });
    const app = await createApp({
        store,
        config: testConfig,
        dbReachable: async () => (dbOk ? { ok: true } : { ok: false, error: "Cannot reach Postgres (ECONNREFUSED)." }),
    });
    return { app, store };
}

const post = (app, path, body, headers = {}) =>
    app.request(path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

test("GET /health: 200 when the database answers, 503 with the reason when not", async () => {
    let { app } = await make(true);
    let res = await app.request("/health");
    assert.equal(res.status, 200);
    assert.equal(/** @type {any} */ (await res.json()).db.ok, true);

    ({ app } = await make(false));
    res = await app.request("/health");
    assert.equal(res.status, 503);
    /** @type {any} */ const body = await res.json();
    assert.equal(body.ok, false);
    assert.match(body.db.error, /ECONNREFUSED/);
});

test("signup -> me -> logout -> me", async () => {
    const { app, store } = await make();
    let res = await post(app, "/auth/signup", { email: "  New@Example.com ", password: "long-enough-pw" });
    assert.equal(res.status, 201);
    const { token, user } = await res.json();
    assert.equal(user.email, "new@example.com");
    assert.equal(user.email_confirmed, false);
    assert.match(res.headers.get("set-cookie") || "", /gc_session=.*HttpOnly/i);
    assert.ok(!JSON.stringify([...store.users.values()]).includes("long-enough-pw"), "password is not stored in clear");

    const auth = { authorization: `Bearer ${token}` };
    res = await app.request("/auth/me", { headers: auth });
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).is_admin, false);

    res = await post(app, "/auth/logout", {}, auth);
    assert.equal(res.status, 200);
    assert.equal(store.sessions.size, 0, "logout removes the session row");
    assert.equal((await app.request("/auth/me", { headers: auth })).status, 401);
});

test("signup rejects a bad email, a short password and a duplicate", async () => {
    const { app } = await make();
    assert.equal((await post(app, "/auth/signup", { email: "nope", password: "long-enough-pw" })).status, 400);
    assert.equal((await post(app, "/auth/signup", { email: "a@b.co", password: "short" })).status, 400);
    assert.equal((await post(app, "/auth/signup", "not json")).status, 400);
    assert.equal((await post(app, "/auth/signup", { email: "a@b.co", password: "long-enough-pw" })).status, 201);
    assert.equal((await post(app, "/auth/signup", { email: "A@B.co", password: "long-enough-pw" })).status, 409);
});

test("login: right password works, wrong password and unknown email look the same", async () => {
    const { app } = await make();
    await post(app, "/auth/signup", { email: "owner@example.com", password: "right-password" });

    const ok = await post(app, "/auth/login", { email: "OWNER@example.com", password: "right-password" });
    assert.equal(ok.status, 200);
    assert.ok((await ok.json()).token);

    const wrong = await post(app, "/auth/login", { email: "owner@example.com", password: "wrong-password" });
    const unknown = await post(app, "/auth/login", { email: "nobody@example.com", password: "wrong-password" });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.deepEqual(await wrong.json(), await unknown.json());
});

test("login locks an email out after 10 failures", async () => {
    const { app } = await make();
    await post(app, "/auth/signup", { email: "target@example.com", password: "right-password" });
    for (let i = 0; i < 10; i++) await post(app, "/auth/login", { email: "target@example.com", password: "guess-" + i + "-xx" });
    const res = await post(app, "/auth/login", { email: "target@example.com", password: "right-password" });
    assert.equal(res.status, 429);
});

test("/admin/ping is gated by admin_users", async () => {
    const { app, store } = await make();
    const res = await post(app, "/auth/signup", { email: "admin@example.com", password: "admin-password" });
    const { token, user } = await res.json();
    const auth = { headers: { authorization: `Bearer ${token}` } };
    assert.equal((await app.request("/admin/ping")).status, 401);
    assert.equal((await app.request("/admin/ping", auth)).status, 403);
    store.admins.add(user.id);
    assert.equal((await app.request("/admin/ping", auth)).status, 200);
    assert.equal(/** @type {any} */ (await (await app.request("/auth/me", auth)).json()).is_admin, true);
});

test("public listings: published only, filters, slug lookup", async () => {
    const { app } = await make();
    /** @type {any} */ let body = await (await app.request("/public/listings")).json();
    assert.deepEqual(body.listings.map((l) => l.slug), ["acme-hvac", "cool-air"]);

    body = await (await app.request("/public/listings?city=austin")).json();
    assert.deepEqual(body.listings.map((l) => l.slug), ["acme-hvac"]);

    assert.equal((await app.request("/public/listings?limit=0")).status, 400);
    assert.equal((await app.request("/public/listings/acme-hvac")).status, 200);
    assert.equal((await app.request("/public/listings/secret-co")).status, 404, "pending listings are not public");
    assert.equal((await app.request("/public/listings/Bad_Slug")).status, 404);
});

test("public posts: drafts are invisible", async () => {
    const { app } = await make();
    /** @type {any} */ const body = await (await app.request("/public/posts")).json();
    assert.deepEqual(body.posts.map((p) => p.slug), ["hello-world"]);
    assert.equal((await app.request("/public/posts/hello-world")).status, 200);
    assert.equal((await app.request("/public/posts/draft-post")).status, 404);
});

test("CORS allows the configured origin only", async () => {
    const { app } = await make();
    const ok = await app.request("/public/posts", { headers: { origin: "http://localhost:3100" } });
    assert.equal(ok.headers.get("access-control-allow-origin"), "http://localhost:3100");
    const other = await app.request("/public/posts", { headers: { origin: "https://evil.example" } });
    assert.notEqual(other.headers.get("access-control-allow-origin"), "https://evil.example");
});

test("unknown routes and thrown errors come back as JSON", async () => {
    const store = fakeStore();
    store.listPublishedPosts = async () => { throw new Error("boom: internal detail"); };
    const app = await createApp({ store, config: testConfig, dbReachable: async () => ({ ok: true }) });
    const nf = await app.request("/nope");
    assert.equal(nf.status, 404);
    assert.match(/** @type {any} */ (await nf.json()).error, /No route/);

    const origError = console.error;
    console.error = () => { };
    try {
        const res = await app.request("/public/posts");
        assert.equal(res.status, 500);
        const body = await res.json();
        assert.ok(!JSON.stringify(body).includes("internal detail"), "500s do not leak internals");
    } finally {
        console.error = origError;
    }
});
