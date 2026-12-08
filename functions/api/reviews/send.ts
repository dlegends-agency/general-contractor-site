// POST /api/reviews/send  { check?: boolean }  (Authorization: Bearer <Supabase access token>)
// Sends the signed-in business's own messages that are due now, so a "send now" click does not wait for the timer.
// With check: true it only says which channels are switched on.
import { channelsReady, sendDueMessages } from "../../_lib/customers";
import { getUser, json, ownedListingId, siteOrigin, type Env } from "../../_lib/stripe";

export const onRequestPost = async ({ env, request }: { env: Env; request: Request }) => {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: "Customer messages are not configured" }, 501);
  const user = await getUser(env, request);
  if (!user) return json({ error: "Sign in required" }, 401);
  const listingId = await ownedListingId(env, user.id);
  if (!listingId) return json({ error: "No approved listing on this account" }, 403);

  const channels = channelsReady(env);
  const body = (await request.json().catch(() => ({}))) as { check?: unknown };
  if (body.check === true) return json({ email: channels.includes("email"), sms: channels.includes("sms") });
  if (channels.length === 0) return json({ error: "Customer messages are not configured" }, 501);

  const result = await sendDueMessages(env, siteOrigin(env, request), listingId);
  return result.ok ? json({ sent: result.sent, failed: result.failed, more: result.more }) : json({ error: "Could not send" }, 502);
};
