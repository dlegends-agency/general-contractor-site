// Migration runner. Plain .sql files, applied in filename order, recorded once.
//
//   node db/migrate.js            apply anything outstanding
//   node db/migrate.js --status   say what is applied and what is not, change nothing
//
// Each file runs inside a transaction, so a half-applied migration is not a state
// this can end up in.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool, explainDbError, closePool } from "./pool.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, "migrations");

/** @param {import("pg").PoolClient} client */
async function ensureTable(client) {
    await client.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            name       TEXT PRIMARY KEY,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
    `);
}

async function main() {
    const statusOnly = process.argv.includes("--status");

    let files;
    try {
        files = (await fs.readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
    } catch {
        console.error(`No migrations directory at ${dir}`);
        process.exit(1);
    }

    let client;
    try {
        client = await pool.connect();
    } catch (err) {
        console.error(`\n${explainDbError(err).message}\n`);
        process.exit(1);
    }

    try {
        await ensureTable(client);
        const { rows } = await client.query("SELECT name FROM schema_migrations");
        const applied = new Set(rows.map((r) => r.name));

        if (statusOnly) {
            for (const f of files) console.log(`${applied.has(f) ? "applied" : "PENDING"}  ${f}`);
            const pending = files.filter((f) => !applied.has(f)).length;
            console.log(`\n${files.length} migration(s), ${pending} pending.`);
            return;
        }

        const pending = files.filter((f) => !applied.has(f));
        if (!pending.length) {
            console.log("Nothing to apply — the schema is up to date.");
            return;
        }

        for (const name of pending) {
            const sql = await fs.readFile(path.join(dir, name), "utf8");
            process.stdout.write(`applying ${name} … `);
            try {
                await client.query("BEGIN");
                await client.query(sql);
                await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
                await client.query("COMMIT");
                console.log("ok");
            } catch (err) {
                await client.query("ROLLBACK").catch(() => { });
                console.log("FAILED");
                // Name the file and the line. A migration that fails on line 400 of
                // 900 should not send you reading all 900.
                console.error(`\n${name} failed and was rolled back.`);
                console.error(`  ${err.message}`);
                if (err.position) {
                    const line = sql.slice(0, Number(err.position)).split("\n").length;
                    console.error(`  at line ${line} of the file`);
                }
                if (err.where) console.error(`  where: ${err.where}`);
                if (err.hint) console.error(`  hint: ${err.hint}`);
                process.exitCode = 1;
                return;
            }
        }
        console.log(`\nApplied ${pending.length} migration(s).`);
    } finally {
        client.release();
        await closePool();
    }
}

main().catch(async (err) => {
    console.error(`\n${err.message}\n`);
    await closePool();
    process.exit(1);
});
