// Server entry point.
//
//   node index.js                          development, reads .env.development or .env
//   NODE_ENV=production node index.js      production
//
// A fatal configuration problem stops the process here, with the name of what is
// missing. Starting anyway and failing later means the first symptom is a 500 on
// somebody's sign-in rather than a line in a deploy log.

import { serve } from "@hono/node-server";
import { config, configProblems } from "./config.js";
import { createApp } from "./app.js";
import { closePool, dbReachable } from "./db/pool.js";
import { log } from "./log.js";

const { fatal, degraded } = configProblems();

if (fatal.length) {
    console.error("\nThe server cannot start:\n");
    for (const p of fatal) console.error(`  · ${p}`);
    console.error("\nSee server/.env.example for what each value is.\n");
    process.exit(1);
}
for (const d of degraded) log.warn(d);

// Not fatal: the database can come up after the API (WSL starts lazily). /health
// reports it until it does.
const db = await dbReachable();
if (!db.ok) log.warn("database not reachable at startup", { error: db.error });

const app = await createApp();
const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
    log.info("listening", { port: info.port, env: config.env, cors: config.corsOrigins });
});

async function shutdown(signal) {
    log.info("shutting down", { signal });
    server.close();
    await closePool();
    process.exit(0);
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
