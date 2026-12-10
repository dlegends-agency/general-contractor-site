// Session tokens.
//
// WHY A SESSIONS TABLE AND NOT A SIGNED (JWT-STYLE) TOKEN
// A signed token cannot be taken back: logout only deletes it from the browser,
// and a copy stays valid until it expires. A row can be deleted. The cost is one
// indexed lookup per request, which this site can afford many times over.
//
// The token is 32 random bytes. The database keeps only HMAC-SHA256(AUTH_SECRET,
// token), so a leaked copy of `sessions` (a backup, a dump in a ticket) cannot be
// replayed as sign-ins without the secret too, and rotating AUTH_SECRET signs
// everyone out — which is what rotating it should do.

import crypto from "node:crypto";

export const TOKEN_BYTES = 32;

/** A fresh opaque token, URL-safe. */
export function newToken() {
    return crypto.randomBytes(TOKEN_BYTES).toString("base64url");
}

/**
 * @param {string} token
 * @param {string} secret
 */
export function hashToken(token, secret) {
    if (!secret) throw new Error("hashToken needs a secret");
    return crypto.createHmac("sha256", `gc.session.v1\0${secret}`).update(String(token)).digest("hex");
}

/** Shape check before touching the database: 43 base64url characters. @param {unknown} token */
export function looksLikeToken(token) {
    return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}
