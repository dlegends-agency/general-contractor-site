// Create the development database if it does not exist yet.
//
//   node scripts/create-dev-db.js            creates PGDATABASE (default gc_site_dev)
//
// Connects to the maintenance database `postgres` with the same credentials as
// the server, so it needs CREATEDB on that login. It only ever CREATEs — it never
// drops or alters an existing database.

import pg from "pg";
import { config } from "../config.js";
import { explainDbError } from "../db/pool.js";

const name = config.db.database;
if (!/^[a-z_][a-z0-9_]*$/.test(name)) {
    console.error(`Refusing to create "${name}": use lowercase letters, digits and underscores.`);
    process.exit(1);
}

const client = new pg.Client(config.db.url
    ? { connectionString: config.db.url.replace(/\/[^/?]+(\?|$)/, "/postgres$1"), ssl: config.db.ssl ? { rejectUnauthorized: false } : undefined }
    : { host: config.db.host, port: config.db.port, user: config.db.user, password: config.db.password, database: "postgres", ssl: config.db.ssl ? { rejectUnauthorized: false } : undefined });

try {
    await client.connect();
    const { rows } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    if (rows.length) {
        console.log(`Database "${name}" already exists — left as it is.`);
    } else {
        await client.query(`CREATE DATABASE ${name}`);
        console.log(`Created database "${name}".`);
    }
    const who = await client.query(
        "SELECT current_user AS login, rolcreaterole, rolsuper, version() AS version FROM pg_roles WHERE rolname = current_user",
    );
    console.log(JSON.stringify(who.rows[0]));
} catch (err) {
    console.error(explainDbError(err).message);
    process.exitCode = 1;
} finally {
    await client.end().catch(() => { });
}
