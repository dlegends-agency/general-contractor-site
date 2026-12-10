// Who is calling. Runs on every request and sets c.var.user to the signed-in
// user or null; it never rejects on its own. requireUser / requireAdmin are the
// gates, applied per route.
//
// A token is accepted from `Authorization: Bearer <token>` (scripts, the SPA if
// it prefers headers) or from the session cookie (same-site browser use).

import { getCookie } from "hono/cookie";
import { hashToken, looksLikeToken } from "./tokens.js";

/**
 * @typedef {import("../store.js").User} User
 * @typedef {{ Variables: { user: User | null, token: string | null, isAdmin?: boolean } }} AppEnv
 */

/** @param {import("hono").Context} c @param {string} cookieName */
export function readToken(c, cookieName) {
    const h = c.req.header("authorization") || "";
    const m = /^Bearer\s+(\S+)$/i.exec(h);
    if (m) return m[1];
    return getCookie(c, cookieName) || null;
}

/**
 * @param {{ store: import("../store.js").Store, secret: string, cookieName: string }} deps
 * @returns {import("hono").MiddlewareHandler<AppEnv>}
 */
export function sessionMiddleware({ store, secret, cookieName }) {
    return async (c, next) => {
        c.set("user", null);
        c.set("token", null);
        const token = readToken(c, cookieName);
        // A malformed token is treated as no token: no database round-trip for junk.
        if (token && looksLikeToken(token)) {
            const user = await store.findSessionUser(hashToken(token, secret));
            if (user) {
                c.set("user", user);
                c.set("token", token);
            }
        }
        await next();
    };
}

/** 401 unless signed in. @type {import("hono").MiddlewareHandler<AppEnv>} */
export const requireUser = async (c, next) => {
    if (!c.get("user")) return c.json({ error: "Sign in first." }, 401);
    await next();
};

/**
 * 401 unless signed in, 403 unless an admin — the API-side equivalent of the
 * `public.is_admin()` checks in the RLS policies and RPCs.
 *
 * @param {import("../store.js").Store} store
 * @returns {import("hono").MiddlewareHandler<AppEnv>}
 */
export function requireAdmin(store) {
    return async (c, next) => {
        const user = c.get("user");
        if (!user) return c.json({ error: "Sign in first." }, 401);
        const admin = await store.isAdmin(user.id);
        c.set("isAdmin", admin);
        if (!admin) return c.json({ error: "Admins only." }, 403);
        await next();
    };
}
