// POST /api/notify/customers   (header: X-Notify-Secret)
// Sends the review requests and campaign messages that are due. The database calls this every 10 minutes (kick_customer_messages).
// Safe to call at any time.
import { channelsReady, sendDueMessages } from "../../_lib/customers";
import { secretsMatch } from "../../_lib/email";
import { json, siteOrigin, type Env } from "../../_lib/stripe";

export const onRequestPost = async ({ env, request }: { env: Env; request: Request }) => {
  if (!env.NOTIFY_SECRET || !env.SUPABASE_SERVICE_ROLE_KEY || channelsReady(env).length === 0) return json({ error: "Customer messages are not configured" }, 501);
  if (!secretsMatch(request.headers.get("X-Notify-Secret"), env.NOTIFY_SECRET)) return json({ error: "Forbidden" }, 403);
  const result = await sendDueMessages(env, siteOrigin(env, request), null);
  return result.ok ? json({ sent: result.sent, failed: result.failed, more: result.more }) : json({ error: "Could not send" }, 502);
};
