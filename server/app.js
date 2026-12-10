// The HTTP surface: health, auth, and the first public read routes.
//
// createApp() takes its dependencies so tests can hand it a fake store and a
// fake health check and exercise every route with app.request() — no Postgres.

import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { config as defaultConfig, configProblems } from "./config.js";
import { logger } from "./log.js";
import { sessionMiddleware, requireAdmin } from "./auth/middleware.js";
import { authRoutes } from "./routes/auth.js";
import { publicRoutes } from "./routes/public.js";

const log = logger("http");

/**
 * @param {{
 *   store?: import("./store.js").Store,
 *   dbReachable?: () => Promise<{ ok: boolean, error?: string }>,
 *   config?: typeof defaultConfig,
 * }} [deps]
 */
export async function createApp(deps = {}) {
    const config = deps.config || defaultConfig;
    // The real store and pool are imported lazily, so a test that passes its own
    // never opens a connection pool.
    const store = deps.store || (await import("./store.js")).pgStore;
    const dbReachable = deps.dbReachable || (await import("./db/pool.js")).dbReachable;

    /** @type {Hono<import("./auth/middleware.js").AppEnv>} */
    const app = new Hono();

    app.use("*", cors({
        origin: config.corsOrigins,
        credentials: true,
        allowMethods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allowHeaders: ["Content-Type", "Authorization"],
        maxAge: 600,
    }));

    // Every error leaves as JSON. A 500 says nothing about the internals — the
    // detail goes to the log, where only the operator reads it.
    app.onError((err, c) => {
        if (err instanceof HTTPException) return c.json({ error: err.message || "Request failed." }, err.status);
        log.error("unhandled error", { method: c.req.method, path: c.req.path, error: err });
        return c.json({ error: "Something went wrong on our side." }, 500);
    });
    app.notFound((c) => c.json({ error: `No route for ${c.req.method} ${c.req.path}.` }, 404));

    app.get("/health", async (c) => {
        const db = await dbReachable();
        const problems = configProblems(config);
        const ok = db.ok && !problems.fatal.length;
        return c.json({
            ok,
            env: config.env,
            db: db.ok ? { ok: true } : { ok: false, error: db.error },
            config: { fatal: problems.fatal, degraded: problems.degraded },
        }, ok ? 200 : 503);
    });

    app.use("*", sessionMiddleware({ store, secret: config.auth.secret, cookieName: config.auth.cookieName }));

    app.route("/auth", authRoutes({ store, config }));
    app.route("/public", publicRoutes({ store }));

    // The admin gate, wired and tested; admin routes land under /admin as the
    // RPCs in docs/rpc-inventory.md are ported.
    app.get("/admin/ping", requireAdmin(store), (c) => c.json({ ok: true, admin: true }));

    return app;
}
