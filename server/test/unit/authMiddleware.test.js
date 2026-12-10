// The session middleware decides who c.var.user is. Tested on a bare Hono app
// so the only thing under test is the middleware and the two gates.

import test from "node:test";
import assert from "node:assert/strict";
import { Hono } from "hono";
import { sessionMiddleware, requireUser, requireAdmin } from "../../auth/middleware.js";
import { newToken, hashToken } from "../../auth/tokens.js";
import { fakeStore } from "./_fakeStore.js";

const SECRET = "s".repeat(64);
const COOKIE = "gc_session";

async function setup() {
    const store = fakeStore();
    const user = await store.createUser("Owner@Example.com", "scrypt$x");
    const token = newToken();
    await store.createSession(user.id, hashToken(token, SECRET), new Date(Date.now() + 60_000));
    /** @type {Hono<import("../../auth/middleware.js").AppEnv>} */
    const app = new Hono();
    app.use("*", sessionMiddleware({ store, secret: SECRET, cookieName: COOKIE }));
    app.get("/who", (c) => c.json({ user: c.get("user")?.email || null }));
    app.get("/private", requireUser, (c) => c.json({ ok: true }));
    app.get("/admin", requireAdmin(store), (c) => c.json({ ok: true }));
    return { app, store, user, token };
}

test("no token: user is null, not an error", async () => {
    const { app } = await setup();
    const res = await app.request("/who");
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { user: null });
});

test("a valid bearer token sets c.var.user", async () => {
    const { app, token } = await setup();
    const res = await app.request("/who", { headers: { authorization: `Bearer ${token}` } });
    assert.deepEqual(await res.json(), { user: "owner@example.com" });
});

test("the session cookie works the same as the header", async () => {
    const { app, token } = await setup();
    const res = await app.request("/who", { headers: { cookie: `${COOKIE}=${token}` } });
    assert.deepEqual(await res.json(), { user: "owner@example.com" });
});

test("a wrong, malformed or expired token is treated as signed out", async () => {
    const { app, store, user } = await setup();
    const expired = newToken();
    await store.createSession(user.id, hashToken(expired, SECRET), new Date(Date.now() - 1000));
    for (const t of [newToken(), "not-a-token", expired]) {
        const res = await app.request("/who", { headers: { authorization: `Bearer ${t}` } });
        assert.deepEqual(await res.json(), { user: null }, t);
    }
});

test("a token minted under another secret does not work", async () => {
    const { app, store, user } = await setup();
    const t = newToken();
    await store.createSession(user.id, hashToken(t, "other".repeat(10)), new Date(Date.now() + 60_000));
    const res = await app.request("/who", { headers: { authorization: `Bearer ${t}` } });
    assert.deepEqual(await res.json(), { user: null });
});

test("requireUser: 401 signed out, 200 signed in", async () => {
    const { app, token } = await setup();
    assert.equal((await app.request("/private")).status, 401);
    assert.equal((await app.request("/private", { headers: { authorization: `Bearer ${token}` } })).status, 200);
});

test("requireAdmin: 401 signed out, 403 for a non-admin, 200 for an admin", async () => {
    const { app, store, user, token } = await setup();
    const auth = { headers: { authorization: `Bearer ${token}` } };
    assert.equal((await app.request("/admin")).status, 401);
    assert.equal((await app.request("/admin", auth)).status, 403);
    store.admins.add(user.id);
    assert.equal((await app.request("/admin", auth)).status, 200);
});
