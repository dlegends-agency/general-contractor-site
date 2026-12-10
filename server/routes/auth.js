// POST /auth/signup, POST /auth/login, POST /auth/logout, GET /auth/me
//
// Both signup and login answer with the token in the JSON body AND an HttpOnly
// cookie, so the SPA can use either. Error messages for a failed sign-in never
// say whether the email exists.

import { Hono } from "hono";
import { setCookie, deleteCookie } from "hono/cookie";
import { z } from "zod";
import { hashPassword, verifyPassword, burnVerify, needsRehash, MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } from "../auth/password.js";
import { newToken, hashToken } from "../auth/tokens.js";
import { requireUser } from "../auth/middleware.js";

const Credentials = z.object({
    email: z.string().trim().toLowerCase().max(254).email("Enter a valid email address."),
    password: z.string()
        .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
        .max(MAX_PASSWORD_LENGTH, `Use at most ${MAX_PASSWORD_LENGTH} characters.`),
});

// Failed sign-ins per email, in memory: enough to stop a single-process
// password-guessing loop. Behind several instances this moves to the database.
const MAX_FAILS = 10;
const FAIL_WINDOW_MS = 15 * 60 * 1000;
/** @type {Map<string, { n: number, until: number }>} */
const fails = new Map();
export function resetLoginLimiter() { fails.clear(); }
const lockedOut = (email) => {
    const f = fails.get(email);
    if (!f) return false;
    if (Date.now() > f.until) { fails.delete(email); return false; }
    return f.n >= MAX_FAILS;
};
const noteFail = (email) => {
    const f = fails.get(email);
    if (!f || Date.now() > f.until) fails.set(email, { n: 1, until: Date.now() + FAIL_WINDOW_MS });
    else f.n += 1;
};

/** @param {import("../store.js").User} u */
const publicUser = (u) => ({ id: u.id, email: u.email, email_confirmed: Boolean(u.email_confirmed_at), created_at: u.created_at });

/**
 * @param {{ store: import("../store.js").Store, config: import("../config.js").config }} deps
 */
export function authRoutes({ store, config }) {
    /** @type {Hono<import("../auth/middleware.js").AppEnv>} */
    const r = new Hono();
    const { secret, sessionDays, cookieName } = config.auth;

    /** @param {import("hono").Context} c @param {string} userId */
    async function startSession(c, userId) {
        const token = newToken();
        const expiresAt = new Date(Date.now() + sessionDays * 864e5);
        await store.createSession(userId, hashToken(token, secret), expiresAt, c.req.header("user-agent") || "");
        setCookie(c, cookieName, token, {
            httpOnly: true,
            secure: config.env === "production",
            sameSite: "Lax",
            path: "/",
            expires: expiresAt,
        });
        return { token, expires_at: expiresAt.toISOString() };
    }

    /** @param {import("hono").Context} c */
    async function readCredentials(c) {
        const body = await c.req.json().catch(() => null);
        return Credentials.safeParse(body);
    }

    r.post("/signup", async (c) => {
        const parsed = await readCredentials(c);
        if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message || "Invalid request." }, 400);
        const { email, password } = parsed.data;
        const user = await store.createUser(email, await hashPassword(password));
        if (!user) return c.json({ error: "An account with this email already exists. Sign in instead." }, 409);
        const session = await startSession(c, user.id);
        return c.json({ user: publicUser(user), ...session }, 201);
    });

    r.post("/login", async (c) => {
        const parsed = await readCredentials(c);
        // A too-short password on login is just a wrong password; do not say more.
        if (!parsed.success) return c.json({ error: "Wrong email or password." }, 401);
        const { email, password } = parsed.data;
        if (lockedOut(email)) return c.json({ error: "Too many failed sign-ins. Try again in 15 minutes." }, 429);

        const user = await store.findUserByEmail(email);
        const ok = user ? await verifyPassword(password, user.password_hash) : await burnVerify(password);
        if (!user || !ok) {
            noteFail(email);
            return c.json({ error: "Wrong email or password." }, 401);
        }
        fails.delete(email);
        if (needsRehash(user.password_hash)) await store.setPasswordHash(user.id, await hashPassword(password));
        const session = await startSession(c, user.id);
        return c.json({ user: publicUser(user), ...session });
    });

    // Idempotent: logging out without a session is still a success.
    r.post("/logout", async (c) => {
        const token = c.get("token");
        if (token) await store.deleteSession(hashToken(token, secret));
        deleteCookie(c, cookieName, { path: "/" });
        return c.json({ ok: true });
    });

    r.get("/me", requireUser, async (c) => {
        const user = c.get("user");
        return c.json({ user: publicUser(user), is_admin: await store.isAdmin(user.id) });
    });

    return r;
}
