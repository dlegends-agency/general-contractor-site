// Optional data, kept out of the migrations on purpose.
//
//   node db/seed.js                 apply every db/seeds/*.sql in filename order
//   node db/seed.js zip             only the files whose name contains "zip"
//
// 001 is the Texas ZIP code table the lead router needs (zip_centroids) — load it
// on any real database. 002/003 are the HVAC demo listings and blog posts; every
// seed is re-runnable (existing slugs are skipped, ZIPs are upserted). Each file
// runs in its own transaction.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tx, closePool } from "./pool.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, "seeds");
const filter = process.argv[2] || "";

try {
    const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".sql") && f.includes(filter)).sort();
    if (!files.length) console.log(`No seed files match "${filter}".`);
    for (const name of files) {
        const sql = await fs.readFile(path.join(dir, name), "utf8");
        process.stdout.write(`seeding ${name} … `);
        await tx((client) => client.query(sql));
        console.log("ok");
    }
} catch (err) {
    console.log("FAILED");
    console.error(`  ${err.message}`);
    process.exitCode = 1;
} finally {
    await closePool();
}
