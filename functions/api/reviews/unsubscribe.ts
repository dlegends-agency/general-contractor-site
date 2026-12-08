// GET  /api/reviews/unsubscribe?t=<token>  a page with one button
// POST /api/reviews/unsubscribe?t=<token>  stops that business writing to that address
// Opening the page changes nothing, because mail scanners open links by themselves.
import { db, type Env } from "../../_lib/stripe";

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const page = (title: string, inner: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head><body style="margin:0;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;color:#14213d"><main style="max-width:440px;margin:15vh auto;background:#fff;border-radius:16px;padding:28px;text-align:center"><h1 style="font-size:22px">${title}</h1>${inner}</main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
const broken = () => page("This link does not work", "<p>Reply to the message instead and ask the business to stop.</p>", 400);

export const onRequestGet = async ({ request }: { env: Env; request: Request }) => {
  const token = new URL(request.url).searchParams.get("t") ?? "";
  if (!TOKEN.test(token)) return broken();
  return page("Stop these messages?", `<p>You will not get any more from this business.</p><form method="post" action="?t=${token}"><button style="background:#cf1019;color:#fff;border:0;border-radius:999px;padding:12px 22px;font-size:15px;font-weight:bold;cursor:pointer">Yes, stop them</button></form>`);
};

export const onRequestPost = async ({ env, request }: { env: Env; request: Request }) => {
  const token = new URL(request.url).searchParams.get("t") ?? "";
  if (!TOKEN.test(token) || !env.SUPABASE_SERVICE_ROLE_KEY) return broken();
  const res = await db(env, "rpc/unsubscribe_customer", { method: "POST", body: JSON.stringify({ p_token: token }) });
  if (!res.ok || (await res.json()) !== true) return broken();
  return page("Done", "<p>You will not get any more messages from this business.</p>");
};
