// Structured logging, one JSON object per line, with one rule: a secret never
// reaches a log line. Keys that look like credentials are dropped wholesale, and
// known token shapes are masked inside free text.

const SECRET_KEY = /(secret|token|password|passwd|api[-_]?key|authorization|cookie|credential|bearer|hash)/i;
const SECRET_SHAPE = [
    /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, // JWTs (Supabase keys are JWTs)
    /\bsb_(?:secret|publishable)_[A-Za-z0-9_-]{10,}\b/g,                  // newer Supabase keys
    /\bsk_(?:live|test)_[A-Za-z0-9]{10,}\b/g,                              // Stripe secret keys
    /\bpostgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@/g,                             // connection strings with a password
];

const REDACTED = "[redacted]";

/** Replace known secret shapes anywhere in a string. */
export function scrubText(s) {
    let out = String(s);
    for (const re of SECRET_SHAPE) out = out.replace(re, REDACTED);
    return out;
}

/**
 * Deep-scrub a value: secret-looking KEYS are dropped, secret-shaped VALUES are masked.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
export function scrub(value, depth = 0) {
    if (depth > 6) return "[deep]";
    if (value == null) return value;
    if (typeof value === "string") return scrubText(value);
    if (typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
    if (value instanceof Error) return { name: value.name, message: scrubText(value.message) };
    /** @type {Record<string, unknown>} */
    const out = {};
    for (const [k, v] of Object.entries(value)) {
        out[k] = SECRET_KEY.test(k) ? REDACTED : scrub(v, depth + 1);
    }
    return out;
}

function emit(level, scope, msg, data) {
    const line = {
        t: new Date().toISOString(),
        level,
        scope,
        msg: scrubText(msg),
        ...(data ? { data: scrub(data) } : {}),
    };
    const text = JSON.stringify(line);
    if (level === "error") console.error(text);
    else if (level === "warn") console.warn(text);
    else console.log(text);
}

/** @param {string} [scope] */
export function logger(scope = "server") {
    return {
        /** @param {string} sub */
        child: (sub) => logger(`${scope}:${sub}`),
        debug: (msg, data = undefined) => { if (process.env.DEBUG) emit("debug", scope, msg, data); },
        info: (msg, data = undefined) => emit("info", scope, msg, data),
        warn: (msg, data = undefined) => emit("warn", scope, msg, data),
        error: (msg, data = undefined) => emit("error", scope, msg, data),
    };
}

export const log = logger();
