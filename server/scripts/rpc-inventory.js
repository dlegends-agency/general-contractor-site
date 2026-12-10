// Write docs/rpc-inventory.md: every function in the migrated schema and every
// table the site touches through Supabase, with who calls it and a suggested
// Hono route. Needs the migrated database (it reads the catalog, so it sees the
// FINAL definition and grants, not the first one in the SQL).
//
//   node scripts/rpc-inventory.js

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { query, closePool } from "../db/pool.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..", "..");
const out = path.resolve(here, "..", "docs", "rpc-inventory.md");

/** @param {string} dir @returns {string[]} */
function walk(dir) {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
        const p = path.join(dir, d.name);
        if (d.isDirectory()) return d.name === "node_modules" ? [] : walk(p);
        return /\.(ts|tsx|js|jsx|mjs)$/.test(d.name) ? [p] : [];
    });
}

const AREAS = { src: "browser", functions: "Pages Functions (service role)", scripts: "scripts / GitHub Actions (service role)" };
/** name -> Set of "area: file" */
const rpcUse = new Map();
/** table -> { ops: Set, files: Set, areas: Set } */
const tableUse = new Map();

for (const [top, area] of Object.entries(AREAS)) {
    for (const file of walk(path.join(repo, top))) {
        const text = fs.readFileSync(file, "utf8");
        const rel = path.relative(repo, file).replace(/\\/g, "/");
        for (const m of text.matchAll(/\.rpc\(\s*["'`](\w+)["'`]/g)) {
            if (!rpcUse.has(m[1])) rpcUse.set(m[1], new Set());
            rpcUse.get(m[1]).add(`${area === "browser" ? "" : area + ": "}${rel}`);
        }
        for (const m of text.matchAll(/\.from\(\s*["'`](\w+)["'`]\s*\)((?:\s*\.\w+\([^)]*\))?)/g)) {
            const t = m[1];
            const op = (/\.(select|insert|update|delete|upsert)\(/.exec(m[2]) || [])[1] || "select";
            if (!tableUse.has(t)) tableUse.set(t, { ops: new Set(), files: new Set(), areas: new Set() });
            const u = tableUse.get(t);
            u.ops.add(op);
            u.files.add(rel);
            u.areas.add(area);
        }
    }
}

const kebab = (s) => s.replace(/_/g, "-");

/** Suggest a route from the name, the grants and who calls it. */
function suggest(f) {
    if (f.returns_trigger) return "— trigger function, stays in the database";
    if (!f.anon && !f.authenticated && !f.service_role) return "— internal helper (no role may call it directly)";
    if (f.name === "is_admin") return "done: `is_admin` in GET /auth/me; `requireAdmin` middleware";
    if (!rpcUse.has(f.name) && f.volatility === "i") return "— pure SQL helper, used inside other functions; no route";
    if (!f.anon && !f.authenticated) return `internal: call from the API/job with the service connection (\`/internal/${kebab(f.name)}\` if a job needs HTTP)`;
    const read = /^(my_|get_|list_|admin_.*(_list|_counts?|_health|_export.*|_stats|_report|_search)$|.*_(list|counts?|summary|stats)$|is_|has_|business_conversations|conversation_messages)/.test(f.name)
        && f.volatility !== "v" ? "GET" : (f.volatility === "v" ? "POST" : "GET");
    if (f.name.startsWith("admin_")) return `${read} /admin/${kebab(f.name.slice(6))}`;
    if (f.name.startsWith("my_")) return `${read} /me/${kebab(f.name.slice(3))}`;
    if (f.anon) return `${read} /public/${kebab(f.name)}`;
    return `${read} /app/${kebab(f.name)}`;
}

function suggestTable(t, u) {
    const files = [...u.files].join(" ");
    const scope = /components\/admin/.test(files) ? "admin" : /components\/contractor/.test(files) ? "me" : "public";
    const ops = [...u.ops];
    const verbs = ops.filter((o) => o !== "rest").map((o) => ({ select: "GET", insert: "POST", upsert: "PUT", update: "PATCH", delete: "DELETE" })[o]);
    const browser = u.areas.has("browser");
    if (!browser) return `stays server-side (service connection)`;
    if (scope === "public" && ops.every((o) => o === "select")) return `GET /public/${kebab(t)}`;
    return `${[...new Set(verbs)].join(", ")} /${scope}/${kebab(t)}`;
}

try {
    const { rows: fns } = await query(`
        select p.proname as name,
               pg_get_function_identity_arguments(p.oid) as args,
               p.prosecdef as definer,
               p.provolatile as volatility,
               (p.prorettype = 'trigger'::regtype) as returns_trigger,
               has_function_privilege('anon', p.oid, 'execute') as anon,
               has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
               has_function_privilege('service_role', p.oid, 'execute') as service_role
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public'
         order by p.proname, args`);
    const { rows: tables } = await query(`
        select c.relname as name, c.relkind as kind,
               (select count(*) from pg_policies pp where pp.schemaname = 'public' and pp.tablename = c.relname)::int as policies
          from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind in ('r', 'v') and c.relname not in ('schema_migrations')
         order by c.relname`);

    // Server-side code mostly calls PostgREST by URL (`/rest/v1/rpc/<fn>`, `/rest/v1/<table>`) or through small
    // helpers that take the function name as a string, so look for every catalog name as a quoted string or URL
    // segment in functions/ and scripts/.
    for (const [top, area] of Object.entries(AREAS)) {
        if (top === "src") continue;
        for (const file of walk(path.join(repo, top))) {
            const text = fs.readFileSync(file, "utf8");
            const rel = path.relative(repo, file).replace(/\\/g, "/");
            for (const name of new Set(fns.map((f) => f.name))) {
                if (new RegExp(`(["'\`/])${name}(["'\`?/]|$)`, "m").test(text)) {
                    if (!rpcUse.has(name)) rpcUse.set(name, new Set());
                    rpcUse.get(name).add(`${area}: ${rel}`);
                }
            }
            for (const m of text.matchAll(/rest\/v1\/(?!rpc\b)(\w+)/g)) {
                const t = m[1];
                if (!tableUse.has(t)) tableUse.set(t, { ops: new Set(), files: new Set(), areas: new Set() });
                const u = tableUse.get(t);
                u.ops.add("rest");
                u.files.add(rel);
                u.areas.add(area);
            }
        }
    }

    const who = (f) => [f.anon && "anon", f.authenticated && "authenticated", f.service_role && "service_role"].filter(Boolean).join(", ") || "nobody";
    const lines = [];
    lines.push("# RPC and table inventory — the roadmap off Supabase");
    lines.push("");
    lines.push("GENERATED by `server/scripts/rpc-inventory.js` from the migrated database catalog (final definitions and grants) and a grep of");
    lines.push("`src/`, `functions/` and `scripts/` for `.rpc(\"…\")` and `.from(\"…\")`. Regenerate after schema or client changes.");
    lines.push("");
    lines.push("**Suggested route** is a starting point from the function's name, volatility and grants, not a decision:");
    lines.push("`/public/*` signed-out, `/me/*` the signed-in user's own data, `/app/*` other signed-in calls, `/admin/*` behind `requireAdmin`,");
    lines.push("`internal` = only the service connection (Pages Functions / scrapers) calls it today. A port of an RPC is usually just");
    lines.push("`asUser(c.var.user, (db) => db.query('select * from public.<fn>($1, …)', […]))` — the function body already enforces the rules.");
    lines.push("");

    const ported = { listings: "GET /public/listings, GET /public/listings/:slug (published only)", posts: "GET /public/posts, GET /public/posts/:slug (published only)" };

    lines.push(`## Functions called from the codebase (${[...rpcUse.keys()].length})`);
    lines.push("");
    lines.push("| Function | Called from | Executable by | Suggested route |");
    lines.push("|---|---|---|---|");
    const byName = new Map();
    for (const f of fns) { if (!byName.has(f.name)) byName.set(f.name, []); byName.get(f.name).push(f); }
    for (const name of [...rpcUse.keys()].sort()) {
        const defs = byName.get(name);
        const callers = [...rpcUse.get(name)].map((s) => s.replace(/^src\//, "")).join("<br>");
        if (!defs) { lines.push(`| \`${name}\` | ${callers} | **not in schema** | check — called but not defined in supabase/*.sql |`); continue; }
        for (const f of defs) lines.push(`| \`${name}(${f.args})\` | ${callers} | ${who(f)}${f.definer ? " · definer" : ""} | ${suggest(f)} |`);
    }
    lines.push("");

    const rest = fns.filter((f) => !rpcUse.has(f.name));
    lines.push(`## Functions not called from the codebase (${rest.length}) — triggers, helpers, and anything called only from SQL`);
    lines.push("");
    lines.push("| Function | Executable by | Suggested route |");
    lines.push("|---|---|---|");
    for (const f of rest) lines.push(`| \`${f.name}(${f.args})\` | ${who(f)}${f.definer ? " · definer" : ""} | ${suggest(f)} |`);
    lines.push("");

    lines.push(`## Tables and views read or written directly (${tableUse.size})`);
    lines.push("");
    lines.push("| Table | Operations seen | Used by | Files | Suggested route |");
    lines.push("|---|---|---|---|---|");
    for (const t of [...tableUse.keys()].sort()) {
        const u = tableUse.get(t);
        const exists = tables.some((x) => x.name === t);
        lines.push(`| \`${t}\`${exists ? "" : " **(not in schema)**"} | ${[...u.ops].join(", ")} | ${[...u.areas].join(", ")} | ${[...u.files].map((s) => s.replace(/^src\//, "")).join("<br>")} | ${ported[t] ? `**done:** ${ported[t]}; rest: ` : ""}${suggestTable(t, u)} |`);
    }
    lines.push("");
    const untouched = tables.filter((t) => !tableUse.has(t.name)).map((t) => `\`${t.name}\``);
    lines.push(`## Tables no client code touches directly (${untouched.length})`);
    lines.push("");
    lines.push("Reached only through the functions above, triggers, or not at all: " + untouched.join(", ") + ".");
    lines.push("");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, lines.join("\n"));
    console.log(`wrote ${path.relative(repo, out)}: ${rpcUse.size} called functions, ${rest.length} others, ${tableUse.size} tables`);
} finally {
    await closePool();
}
