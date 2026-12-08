// Sends the review requests and campaign messages that are due. Used by the timer (notify/customers) and by the dashboard (reviews/send).
// Messages are claimed in the database first, so two calls never send the same one twice.
import { DEFAULT_REVIEW, fillTemplate, firstName } from "../../src/lib/customer-messages";
import { escapeHtml, sendEmail } from "./email";
import { OptedOut, sendSms, smsReady } from "./sms";
import { db, type Env } from "./stripe";

export interface Due {
  id: string;
  channel: "email" | "sms";
  kind: "review_request" | "review_reminder" | "campaign";
  recipient: string;
  recipient_name: string | null;
  token: string;
  subject: string | null;
  body: string | null;
  job: string | null;
  business_name: string;
  business_address: string;
  reply_to: string | null;
}

// Cloudflare allows 50 outgoing requests per call: 1 claim + one send per message + 1 finish.
const BATCH = 25;

export const emailReady = (env: Env) => Boolean(env.RESEND_API_KEY && env.NOTIFY_FROM_EMAIL);
export const channelsReady = (env: Env): ("email" | "sms")[] => [...(emailReady(env) ? (["email"] as const) : []), ...(smsReady(env) ? (["sms"] as const) : [])];

/** The finished wording. A review message always carries the link; every message says how to stop. */
export function renderCustomer(m: Due, site: string): { subject: string; text: string; html: string } {
  const isReview = m.kind !== "campaign";
  const link = isReview ? `${site}/api/reviews/go?t=${m.token}` : "";
  const stop = `${site}/api/reviews/unsubscribe?t=${m.token}`;
  const fields = { first_name: firstName(m.recipient_name), business_name: m.business_name, job: m.job ?? "your project", review_link: link };
  const template = m.body?.trim() || (m.channel === "sms" ? DEFAULT_REVIEW.sms_body : DEFAULT_REVIEW.email_body);
  let body = fillTemplate(template, fields).trim();
  if (isReview && !body.includes(link)) body = `${body}\n\n${link}`;

  if (m.channel === "sms") {
    const named = body.includes(m.business_name) ? body : `${m.business_name}: ${body}`;
    return { subject: "", html: "", text: `${named}\nReply STOP to opt out.` };
  }

  const subjectTemplate = m.subject?.trim() || DEFAULT_REVIEW.email_subject;
  const reminder = m.kind === "review_reminder" ? "Reminder: " : "";
  const subject = `${reminder}${fillTemplate(subjectTemplate, fields)}`.replace(/[\r\n]+/g, " ").slice(0, 150);
  const why = `You are getting this because you were a customer of ${m.business_name} (${m.business_address}).`;
  const text = `${body}\n\n--\n${why}\nStop these emails: ${stop}`;
  const paragraphs = escapeHtml(body)
    .split(escapeHtml(link || "\u0000"))
    .join(link ? `<a href="${escapeHtml(link)}" style="display:inline-block;background:#cf1019;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">Leave a Google review</a>` : "")
    .replace(/\n/g, "<br>");
  const html = `<!doctype html><html><body style="margin:0;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;color:#14213d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:28px">
<tr><td>
<p style="margin:0;font-size:15px;line-height:1.6">${paragraphs}</p>
<p style="margin:28px 0 0;font-size:12px;line-height:1.5;color:#64748b">${escapeHtml(why)} <a href="${escapeHtml(stop)}" style="color:#64748b">Stop these emails</a>.</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}

export async function sendDueMessages(env: Env, site: string, listingId: string | null): Promise<{ ok: boolean; sent: number; failed: number; more: boolean }> {
  const claim = await db(env, "rpc/claim_customer_messages", { method: "POST", body: JSON.stringify({ p_limit: BATCH, p_channels: channelsReady(env), p_listing: listingId }) });
  if (!claim.ok) return { ok: false, sent: 0, failed: 0, more: false };
  const rows = (await claim.json()) as Due[];

  const sent: string[] = [];
  const failed: Record<string, string> = {};
  const optout: string[] = [];
  for (const row of rows) {
    try {
      const msg = renderCustomer(row, site);
      if (row.channel === "sms") await sendSms(env, row.recipient, msg.text);
      else await sendEmail(env, { to: row.recipient, subject: msg.subject, html: msg.html, text: msg.text, fromName: `${row.business_name} via Texas Contractor Hub`, replyTo: row.reply_to ?? undefined });
      sent.push(row.id);
    } catch (e) {
      if (e instanceof OptedOut) optout.push(row.id);
      else failed[row.id] = e instanceof Error ? e.message : "send failed";
    }
  }

  if (rows.length > 0) {
    const finish = await db(env, "rpc/finish_customer_messages", { method: "POST", body: JSON.stringify({ p_sent: sent, p_failed: failed, p_optout: optout }) });
    if (!finish.ok) return { ok: false, sent: sent.length, failed: Object.keys(failed).length, more: false };
  }
  return { ok: true, sent: sent.length, failed: Object.keys(failed).length, more: rows.length === BATCH };
}
