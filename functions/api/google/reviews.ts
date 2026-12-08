// GET /api/google/reviews?slug=<listing slug>
// The live Google rating and reviews for a PAID, published listing that is connected to a Google place. Like the star rating,
// nothing is stored or cached (Google's terms do not allow it). Google returns at most five reviews for a place.
import { isPaidNow, placeReviews, writeReviewUrl } from "../../_lib/google";
import { db, type Env } from "../../_lib/stripe";

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const empty = { rating: null, reviews: [], writeUrl: null };

export const onRequestGet = async ({ env, request }: { env: Env; request: Request }) => {
  if (!env.GOOGLE_PLACES_API_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) return reply({ ...empty, unavailable: true }, 501);

  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return reply(empty, 400);

  const res = await db(env, `listings?slug=eq.${encodeURIComponent(slug)}&status=eq.published&select=google_place_id,plan,plan_until&limit=1`);
  const row = res.ok ? ((await res.json()) as { google_place_id: string | null; plan: string | null; plan_until: string | null }[])[0] : undefined;
  if (!row?.google_place_id || !isPaidNow(row)) return reply(empty);

  try {
    return reply({ ...(await placeReviews(env, row.google_place_id)), writeUrl: writeReviewUrl(row.google_place_id) });
  } catch {
    return reply({ ...empty, unavailable: true }, 502);
  }
};
