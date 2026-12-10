// Configuration, read once at boot and validated loudly.
//
// A missing value is reported here, by name, at startup — not as an opaque 500 on
// the first sign-in. Credentials are never logged and never put in a response.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const here = path.dirname(fileURLToPath(import.meta.url));

process.env.NODE_ENV = process.env.NODE_ENV || "development";
const own = path.join(here, `.env.${process.env.NODE_ENV}`);
dotenv.config({ path: fs.existsSync(own) ? own : path.join(here, ".env"), quiet: true });

const str = (k, dflt = "") => String(process.env[k] ?? dflt).trim();
const num = (k, dflt) => (str(k) !== "" && Number.isFinite(Number(process.env[k])) ? Number(process.env[k]) : dflt);
const bool = (k, dflt = false) => {
    const v = str(k).toLowerCase();
    if (!v) return dflt;
    return v === "1" || v === "true" || v === "yes";
};
const list = (k, dflt) => str(k, dflt).split(",").map((s) => s.trim()).filter(Boolean);

/** The shortest AUTH_SECRET accepted. 32 characters of random is 192+ bits. */
export const MIN_SECRET_LENGTH = 32;

const configuredSecret = str("AUTH_SECRET");

export const config = {
    env: process.env.NODE_ENV,
    port: num("PORT", 8787),

    db: {
        url: str("DATABASE_URL"),
        host: str("PGHOST", "localhost"),
        port: num("PGPORT", 5432),
        user: str("PGUSER", "postgres"),
        password: str("PGPASSWORD"),
        database: str("PGDATABASE", "gc_site_dev"),
        ssl: bool("PGSSL", false),
    },

    auth: {
        // Keys the HMAC that session tokens are stored under. In development an
        // unset secret is replaced by a random one per process (sessions then do
        // not survive a restart, and configProblems says so); in production it is
        // fatal.
        secret: configuredSecret || (process.env.NODE_ENV === "production" ? "" : crypto.randomBytes(32).toString("hex")),
        secretConfigured: Boolean(configuredSecret),
        sessionDays: num("SESSION_DAYS", 14),
        cookieName: str("SESSION_COOKIE", "gc_session"),
    },

    corsOrigins: list("CORS_ORIGIN", "http://localhost:3100"),
};

/**
 * What is wrong with the configuration. `fatal` stops the server from starting;
 * `degraded` is logged as a warning and the server runs.
 *
 * @param {typeof config} [c]
 * @returns {{ fatal: string[], degraded: string[] }}
 */
export function configProblems(c = config) {
    const fatal = [];
    const degraded = [];

    if (!c.db.url && !c.db.password && c.env !== "development") {
        fatal.push("No database credentials: set DATABASE_URL, or PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE.");
    }

    if (!c.auth.secretConfigured) {
        if (c.env === "production") {
            fatal.push(
                `AUTH_SECRET is not set. It keys the session tokens; generate one with ` +
                `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`,
            );
        } else {
            degraded.push("AUTH_SECRET is not set — using a random one for this process, so sign-ins end on every restart.");
        }
    } else if (c.auth.secret.length < MIN_SECRET_LENGTH) {
        fatal.push(`AUTH_SECRET is shorter than ${MIN_SECRET_LENGTH} characters.`);
    }

    if (!Number.isInteger(c.port) || c.port < 1 || c.port > 65535) {
        fatal.push(`PORT must be a whole number from 1 to 65535 (got ${c.port}).`);
    }
    if (!(c.auth.sessionDays > 0)) fatal.push("SESSION_DAYS must be a positive number.");

    if (!c.corsOrigins.length) {
        degraded.push("CORS_ORIGIN is empty — no browser origin can call the API.");
    } else if (c.corsOrigins.includes("*") && c.env === "production") {
        degraded.push("CORS_ORIGIN is '*' in production — any site can call the API from a visitor's browser.");
    }

    return { fatal, degraded };
}
