// The Postgres pool, plus the one error message this project most needs to get
// right: a connection failure is not a SQL problem, and should not read like one.
//
// On the dev machine Postgres runs inside WSL, which shuts down when idle and
// takes the database with it. `pg` reports that as a bare ECONNREFUSED. So
// connection failures are translated here, once, into a sentence naming the cause.

import pg from "pg";
import { config } from "../config.js";
import { logger } from "../log.js";

const log = logger("db");

export const pool = config.db.url
    ? new pg.Pool({ connectionString: config.db.url, ssl: config.db.ssl ? { rejectUnauthorized: false } : undefined })
    : new pg.Pool({
        host: config.db.host,
        port: config.db.port,
        user: config.db.user,
        password: config.db.password,
        database: config.db.database,
        ssl: config.db.ssl ? { rejectUnauthorized: false } : undefined,
    });

// An idle-client error (the server went away) must not take the process down.
pool.on("error", (err) => log.error("idle client error", { error: err.message }));

const where = () =>
    config.db.url ? "DATABASE_URL" : `${config.db.host}:${config.db.port}/${config.db.database}`;

/**
 * Turn a driver-level connection failure into a sentence that names the cause.
 * A genuine SQL error is passed through untouched — it already says what is wrong.
 *
 * @param {any} err
 * @returns {Error}
 */
export function explainDbError(err) {
    const code = err?.code || "";
    const target = where();

    if (code === "ECONNREFUSED" || code === "ENOTFOUND" || code === "EHOSTUNREACH") {
        return new Error(
            `Cannot reach Postgres at ${target} (${code}).\n` +
            "  · If Postgres is in WSL: WSL shuts down when idle and takes it with it.\n" +
            "    Start it with:  wsl -d Ubuntu -- sudo service postgresql start\n" +
            "  · Otherwise check the server is running and PGHOST/PGPORT are right.\n" +
            "This is a connection problem, not a problem with the SQL.",
        );
    }
    if (code === "28P01") {
        return new Error(`Postgres refused the password for user "${config.db.user}" at ${target} (28P01).`);
    }
    if (code === "3D000") {
        return new Error(
            `Database "${config.db.database}" does not exist at ${target} (3D000).\n` +
            `  Create it with:  createdb ${config.db.database}`,
        );
    }
    if (code === "ETIMEDOUT" || code === "ECONNRESET") {
        return new Error(`Connection to Postgres at ${target} timed out or was reset (${code}).`);
    }
    return err instanceof Error ? err : new Error(String(err));
}

/**
 * @param {string} text
 * @param {unknown[]} [params]
 */
export async function query(text, params = []) {
    try {
        return await pool.query(text, params);
    } catch (err) {
        throw explainDbError(err);
    }
}

/**
 * Run several statements in one transaction.
 * @template T
 * @param {(client: pg.PoolClient) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function tx(fn) {
    let client;
    try {
        client = await pool.connect();
    } catch (err) {
        throw explainDbError(err);
    }
    try {
        await client.query("BEGIN");
        const out = await fn(client);
        await client.query("COMMIT");
        return out;
    } catch (err) {
        await client.query("ROLLBACK").catch(() => { });
        throw explainDbError(err);
    } finally {
        client.release();
    }
}

/**
 * Run `fn` in a transaction that the database sees as this caller — the
 * replacement for the Supabase JWT. `app.uid()`, `app.role()` and `app.jwt()`
 * (migration 001) read these settings, so the ported functions and RLS policies
 * behave as they did under Supabase. `set_config(..., true)` is transaction-local:
 * nothing leaks to the next request that borrows the pooled connection.
 *
 * With `enforceRls`, the transaction also switches to the matching NOLOGIN role
 * (anon / authenticated), so table grants and row-level security apply exactly as
 * they did for the browser. Without it the API's own login (the table owner) runs
 * the statements and authorization is the route's job.
 *
 * @template T
 * @param {{ id: string, email: string } | null} user
 * @param {(client: pg.PoolClient) => Promise<T>} fn
 * @param {{ role?: "anon" | "authenticated" | "service_role", enforceRls?: boolean }} [opts]
 * @returns {Promise<T>}
 */
export function asUser(user, fn, opts = {}) {
    const role = opts.role || (user ? "authenticated" : "anon");
    return tx(async (client) => {
        await client.query(
            "SELECT set_config('app.user_id', $1, true), set_config('app.user_email', $2, true), set_config('app.role', $3, true)",
            [user?.id || "", user?.email || "", role],
        );
        // `role` is one of three literals (checked here, not trusted from the type),
        // so interpolating it is safe; SET ROLE takes no bind parameters.
        if (opts.enforceRls) {
            if (!["anon", "authenticated", "service_role"].includes(role)) throw new Error(`unknown role ${role}`);
            await client.query(`SET LOCAL ROLE ${role}`);
        }
        return fn(client);
    });
}

/** Is the database reachable right now? For /health — never throws. */
export async function dbReachable() {
    try {
        await pool.query("SELECT 1");
        return { ok: true };
    } catch (err) {
        return { ok: false, error: explainDbError(err).message };
    }
}

export async function closePool() {
    await pool.end().catch(() => { });
}
