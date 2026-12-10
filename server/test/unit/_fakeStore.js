// An in-memory stand-in for store.js, so route tests run without Postgres.
// Keep it in step with pgStore: same method names, same return shapes.

import crypto from "node:crypto";

/** @returns {any} */
export function fakeStore({ listings = [], posts = [] } = {}) {
    /** @type {Map<string, any>} */
    const users = new Map();
    /** @type {Map<string, { userId: string, expiresAt: Date }>} */
    const sessions = new Map();
    const admins = new Set();

    const strip = ({ password_hash, ...u }) => u;

    const store = {
        users, sessions, admins,
        async findUserByEmail(email) {
            return [...users.values()].find((u) => u.email === email.trim().toLowerCase()) || null;
        },
        async createUser(email, passwordHash) {
            const e = email.trim().toLowerCase();
            if ([...users.values()].some((u) => u.email === e)) return null;
            const u = { id: crypto.randomUUID(), email: e, password_hash: passwordHash, email_confirmed_at: null, created_at: new Date().toISOString() };
            users.set(u.id, u);
            return strip(u);
        },
        async setPasswordHash(userId, hash) { users.get(userId).password_hash = hash; },
        async createSession(userId, tokenHash, expiresAt) { sessions.set(tokenHash, { userId, expiresAt }); },
        async findSessionUser(tokenHash) {
            const s = sessions.get(tokenHash);
            if (!s || s.expiresAt <= new Date()) return null;
            return strip(users.get(s.userId));
        },
        async deleteSession(tokenHash) { sessions.delete(tokenHash); },
        async isAdmin(userId) { return admins.has(userId); },
        async listPublishedListings(f) {
            return listings
                .filter((l) => l.status === "published")
                .filter((l) => !f.state || l.state.toLowerCase() === f.state.toLowerCase())
                .filter((l) => !f.city || l.city.toLowerCase() === f.city.toLowerCase())
                .slice(f.offset, f.offset + f.limit);
        },
        async getPublishedListing(slug) { return listings.find((l) => l.slug === slug && l.status === "published") || null; },
        async listPublishedPosts(f) { return posts.filter((p) => p.status === "published").slice(f.offset, f.offset + f.limit); },
        async getPublishedPost(slug) { return posts.find((p) => p.slug === slug && p.status === "published") || null; },
    };
    return store;
}
