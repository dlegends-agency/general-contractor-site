// Every database read and write the routes make, in one place.
//
// The routes take a `store` rather than importing the pool, so tests hand
// createApp() an in-memory fake and never need Postgres. Anything added here
// should be added to test/unit/_fakeStore.js as well.

import { query, tx } from "./db/pool.js";

/**
 * @typedef {{ id: string, email: string, email_confirmed_at: Date | string | null, created_at: Date | string }} User
 * @typedef {User & { password_hash: string | null }} UserWithHash
 */

/** Columns of `listings` a signed-out visitor may read today (anon's column grant). */
export const PUBLIC_LISTING_COLUMNS = [
    "id", "created_at", "updated_at", "slug", "status", "business_name", "description", "services", "emergency_service",
    "phone", "email", "website", "address", "city", "state", "postal_code", "service_areas", "source", "source_url",
    "attribution", "plan", "plan_until", "google_rating", "google_review_count", "google_reviews_url", "rating_updated_at",
    "google_place_id", "service_radius_miles", "license_number", "license_verified_at", "verified_at", "business_hours",
    "avatar_path", "cover_image_path", "premium", "unclaimed", "vendor_synced_at",
];
const LISTING_SELECT = PUBLIC_LISTING_COLUMNS.map((c) => `l.${c}`).join(", ");

export const pgStore = {
    // ── Accounts ────────────────────────────────────────────────────────────
    /** @param {string} email @returns {Promise<UserWithHash | null>} */
    async findUserByEmail(email) {
        const { rows } = await query(
            "SELECT id, email, password_hash, email_confirmed_at, created_at FROM users WHERE email = lower(btrim($1))",
            [email],
        );
        return rows[0] || null;
    },

    /**
     * @param {string} email
     * @param {string} passwordHash
     * @returns {Promise<User | null>} null when the email is already taken
     */
    async createUser(email, passwordHash) {
        const { rows } = await query(
            `INSERT INTO users (email, password_hash) VALUES (lower(btrim($1)), $2)
             ON CONFLICT (email) DO NOTHING
             RETURNING id, email, email_confirmed_at, created_at`,
            [email, passwordHash],
        );
        return rows[0] || null;
    },

    /** @param {string} userId @param {string} passwordHash */
    async setPasswordHash(userId, passwordHash) {
        await query("UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1", [userId, passwordHash]);
    },

    // ── Sessions ────────────────────────────────────────────────────────────
    /**
     * @param {string} userId
     * @param {string} tokenHash
     * @param {Date} expiresAt
     * @param {string} [userAgent]
     */
    async createSession(userId, tokenHash, expiresAt, userAgent = "") {
        return tx(async (client) => {
            await client.query(
                "INSERT INTO sessions (user_id, token_hash, expires_at, user_agent) VALUES ($1, $2, $3, $4)",
                [userId, tokenHash, expiresAt, userAgent.slice(0, 400) || null],
            );
            await client.query("UPDATE users SET last_sign_in_at = now() WHERE id = $1", [userId]);
            // Housekeeping: this user's expired sessions go when a new one starts.
            await client.query("DELETE FROM sessions WHERE user_id = $1 AND expires_at < now()", [userId]);
        });
    },

    /** @param {string} tokenHash @returns {Promise<User | null>} */
    async findSessionUser(tokenHash) {
        const { rows } = await query(
            `UPDATE sessions s SET last_seen_at = now()
               FROM users u
              WHERE s.token_hash = $1 AND s.expires_at > now() AND u.id = s.user_id
             RETURNING u.id, u.email, u.email_confirmed_at, u.created_at`,
            [tokenHash],
        );
        return rows[0] || null;
    },

    /** @param {string} tokenHash */
    async deleteSession(tokenHash) {
        await query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);
    },

    /** The same test as public.is_admin(), for a given user. @param {string} userId */
    async isAdmin(userId) {
        const { rows } = await query("SELECT EXISTS (SELECT 1 FROM admin_users WHERE user_id = $1) AS admin", [userId]);
        return Boolean(rows[0]?.admin);
    },

    // ── What signed-out visitors can read ───────────────────────────────────
    // Mirrors src/lib/directory.ts and src/lib/blog.ts. The `status = 'published'`
    // filter is the RLS policy "Public can read published ..." made explicit,
    // because the API's login owns the tables and RLS does not bind the owner.

    /** @param {{ state?: string, city?: string, limit: number, offset: number }} f */
    async listPublishedListings(f) {
        const { rows } = await query(
            `SELECT ${LISTING_SELECT} FROM listings l
              WHERE l.status = 'published'
                AND ($1::text IS NULL OR lower(l.state) = lower($1))
                AND ($2::text IS NULL OR lower(l.city) = lower($2))
              ORDER BY l.business_name, l.id
              LIMIT $3 OFFSET $4`,
            [f.state || null, f.city || null, f.limit, f.offset],
        );
        return rows;
    },

    /** @param {string} slug */
    async getPublishedListing(slug) {
        const { rows } = await query(`SELECT ${LISTING_SELECT} FROM listings l WHERE l.slug = $1 AND l.status = 'published'`, [slug]);
        return rows[0] || null;
    },

    /** @param {{ limit: number, offset: number }} f */
    async listPublishedPosts(f) {
        const { rows } = await query(
            `SELECT slug, title, excerpt, cover_image, published_at, updated_at FROM posts
              WHERE status = 'published' ORDER BY published_at DESC NULLS LAST LIMIT $1 OFFSET $2`,
            [f.limit, f.offset],
        );
        return rows;
    },

    /** @param {string} slug */
    async getPublishedPost(slug) {
        const { rows } = await query(
            `SELECT id, slug, title, excerpt, meta_description, content, cover_image, status, published_at, created_at, updated_at
               FROM posts WHERE slug = $1 AND status = 'published'`,
            [slug],
        );
        return rows[0] || null;
    },
};

/** @typedef {typeof pgStore} Store */
