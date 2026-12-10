// What a signed-out visitor can read today, served from our own database:
//   GET /public/listings            ?state=&city=&limit=&offset=   (src/lib/directory.ts)
//   GET /public/listings/:slug
//   GET /public/posts               ?limit=&offset=               (src/lib/blog.ts)
//   GET /public/posts/:slug

import { Hono } from "hono";
import { z } from "zod";

const Slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(200);
const Page = z.object({
    limit: z.coerce.number().int().min(1).max(200).default(50),
    offset: z.coerce.number().int().min(0).max(100000).default(0),
});
const ListingFilter = Page.extend({
    state: z.string().trim().min(1).max(100).optional(),
    city: z.string().trim().min(1).max(100).optional(),
});

/** @param {{ store: import("../store.js").Store }} deps */
export function publicRoutes({ store }) {
    const r = new Hono();

    r.get("/listings", async (c) => {
        const f = ListingFilter.safeParse(c.req.query());
        if (!f.success) return c.json({ error: f.error.issues[0]?.message || "Invalid query." }, 400);
        const rows = await store.listPublishedListings(f.data);
        return c.json({ listings: rows, limit: f.data.limit, offset: f.data.offset });
    });

    r.get("/listings/:slug", async (c) => {
        const slug = Slug.safeParse(c.req.param("slug"));
        if (!slug.success) return c.json({ error: "Listing not found." }, 404);
        const row = await store.getPublishedListing(slug.data);
        return row ? c.json({ listing: row }) : c.json({ error: "Listing not found." }, 404);
    });

    r.get("/posts", async (c) => {
        const f = Page.safeParse(c.req.query());
        if (!f.success) return c.json({ error: f.error.issues[0]?.message || "Invalid query." }, 400);
        return c.json({ posts: await store.listPublishedPosts(f.data), limit: f.data.limit, offset: f.data.offset });
    });

    r.get("/posts/:slug", async (c) => {
        const slug = Slug.safeParse(c.req.param("slug"));
        if (!slug.success) return c.json({ error: "Post not found." }, 404);
        const row = await store.getPublishedPost(slug.data);
        return row ? c.json({ post: row }) : c.json({ error: "Post not found." }, 404);
    });

    return r;
}
