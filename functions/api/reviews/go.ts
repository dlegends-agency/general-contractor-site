// GET /api/reviews/go?t=<token>
// The link in a review request: notes that it was opened (so no reminder is sent) and goes to the Google "write a review" page.
import { writeReviewUrl } from "../../_lib/google";
import { db, siteOrigin, type Env } from "../../_lib/stripe";

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const onRequestGet = async ({ env, request }: { env: Env; request: Request }) => {
  const token = new URL(request.url).searchParams.get("t") ?? "";
  if (TOKEN.test(token) && env.SUPABASE_SERVICE_ROLE_KEY) {
    const res = await db(env, "rpc/open_review_link", { method: "POST", body: JSON.stringify({ p_token: token }) });
    const place = res.ok ? ((await res.json()) as string | null) : null;
    if (place) return Response.redirect(writeReviewUrl(place), 302);
  }
  return Response.redirect(`${siteOrigin(env, request)}/directory`, 302);
};
