// Password hashing with node:crypto scrypt — no native dependency to build.
//
// Stored form:  scrypt$<N>$<r>$<p>$<salt b64url>$<hash b64url>
// The parameters live in the string, so they can be raised later without
// invalidating existing hashes: verify reads them back, and needsRehash() says
// when a sign-in should re-store the password under the current ones.

import crypto from "node:crypto";
import { promisify } from "node:util";

/** @type {(password: crypto.BinaryLike, salt: crypto.BinaryLike, keylen: number, options: crypto.ScryptOptions) => Promise<Buffer>} */
const scrypt = /** @type {any} */ (promisify(crypto.scrypt));

/** N=2^15, r=8, p=1: ~32 MiB and tens of milliseconds per hash. */
export const PARAMS = Object.freeze({ N: 32768, r: 8, p: 1 });
const KEYLEN = 64;
const SALT_BYTES = 16;
// scrypt refuses to run when 128*N*r exceeds maxmem; give it room for the params above.
const maxmem = (N, r) => 128 * N * r * 2;

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 200;

/**
 * @param {string} password
 * @param {{ N: number, r: number, p: number }} [params]
 * @returns {Promise<string>}
 */
export async function hashPassword(password, params = PARAMS) {
    if (typeof password !== "string" || !password) throw new Error("password must be a non-empty string");
    const salt = crypto.randomBytes(SALT_BYTES);
    const hash = await scrypt(password.normalize("NFKC"), salt, KEYLEN, { ...params, maxmem: maxmem(params.N, params.r) });
    return ["scrypt", params.N, params.r, params.p, salt.toString("base64url"), hash.toString("base64url")].join("$");
}

/** @param {string} stored */
function parse(stored) {
    const parts = String(stored || "").split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") return null;
    const [N, r, p] = parts.slice(1, 4).map(Number);
    if (![N, r, p].every((n) => Number.isInteger(n) && n > 0)) return null;
    if (N > 2 ** 20 || r > 32 || p > 16) return null; // refuse a stored value that would pin the CPU
    const salt = Buffer.from(parts[4], "base64url");
    const hash = Buffer.from(parts[5], "base64url");
    if (!salt.length || !hash.length) return null;
    return { N, r, p, salt, hash };
}

/**
 * Constant-time check of a password against a stored hash. A malformed or
 * missing stored value is a plain `false`, never a throw — a corrupted row must
 * not turn into a 500 that tells an attacker the account exists.
 *
 * @param {string} password
 * @param {string | null | undefined} stored
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(password, stored) {
    const s = parse(stored);
    if (!s || typeof password !== "string") return false;
    const got = await scrypt(password.normalize("NFKC"), s.salt, s.hash.length, { N: s.N, r: s.r, p: s.p, maxmem: maxmem(s.N, s.r) });
    return got.length === s.hash.length && crypto.timingSafeEqual(got, s.hash);
}

/** True when the stored hash used weaker parameters than PARAMS. @param {string} stored */
export function needsRehash(stored) {
    const s = parse(stored);
    return !s || s.N < PARAMS.N || s.r < PARAMS.r || s.p < PARAMS.p;
}

// A real hash of a throwaway password, so signing in as an unknown email costs
// the same scrypt run as a wrong password for a real one (no user-enumeration
// by timing).
let dummy = null;
/** @param {string} password */
export async function burnVerify(password) {
    dummy = dummy || (await hashPassword(crypto.randomBytes(12).toString("hex")));
    await verifyPassword(password, dummy);
    return false;
}
