// configProblems decides whether the server starts. These pin the failure
// directions: production without a secret or a database must refuse to start;
// development must start, but say what it is papering over.

import test from "node:test";
import assert from "node:assert/strict";

const { config, configProblems, MIN_SECRET_LENGTH } = await import("../../config.js");

/** A config like the real one with some fields replaced. */
function withConfig(over = {}) {
    return {
        ...config,
        env: "production",
        port: 8787,
        corsOrigins: ["https://example.com"],
        ...over,
        db: { ...config.db, url: "", password: "pw", ...(over.db || {}) },
        auth: { ...config.auth, secret: "x".repeat(64), secretConfigured: true, sessionDays: 14, ...(over.auth || {}) },
    };
}

test("a complete production config has no problems", () => {
    const p = configProblems(withConfig());
    assert.deepEqual(p.fatal, []);
    assert.deepEqual(p.degraded, []);
});

test("production without AUTH_SECRET is fatal and names the variable", () => {
    const p = configProblems(withConfig({ auth: { secret: "", secretConfigured: false } }));
    assert.equal(p.fatal.length, 1);
    assert.match(p.fatal[0], /AUTH_SECRET/);
});

test("development without AUTH_SECRET runs, degraded", () => {
    const p = configProblems(withConfig({ env: "development", auth: { secret: "random", secretConfigured: false } }));
    assert.deepEqual(p.fatal, []);
    assert.ok(p.degraded.some((d) => /AUTH_SECRET/.test(d)));
});

test("a short AUTH_SECRET is fatal", () => {
    const p = configProblems(withConfig({ auth: { secret: "x".repeat(MIN_SECRET_LENGTH - 1) } }));
    assert.ok(p.fatal.some((f) => /shorter than/.test(f)));
});

test("production with no database credentials is fatal", () => {
    const p = configProblems(withConfig({ db: { url: "", password: "" } }));
    assert.ok(p.fatal.some((f) => /DATABASE_URL/.test(f)));
});

test("DATABASE_URL alone counts as credentials", () => {
    const p = configProblems(withConfig({ db: { url: "postgres://u:p@h/db", password: "" } }));
    assert.deepEqual(p.fatal, []);
});

test("a bad port is fatal; CORS '*' in production is only degraded", () => {
    assert.ok(configProblems(withConfig({ port: 70000 })).fatal.some((f) => /PORT/.test(f)));
    const p = configProblems(withConfig({ corsOrigins: ["*"] }));
    assert.deepEqual(p.fatal, []);
    assert.ok(p.degraded.some((d) => /CORS_ORIGIN/.test(d)));
});

test("defaults: port 8787 and the Vite dev origin", () => {
    // Only meaningful when the environment does not override them.
    if (!process.env.PORT) assert.equal(config.port, 8787);
    if (!process.env.CORS_ORIGIN) assert.deepEqual(config.corsOrigins, ["http://localhost:3100"]);
});
