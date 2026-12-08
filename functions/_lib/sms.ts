// Text messages through Twilio's REST API (no SDK). Settings: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM
// (a phone number such as +15125550100, or a Messaging Service id starting "MG"). US numbers need A2P 10DLC registration in Twilio.
import type { Env } from "./stripe";

export const smsReady = (env: Env) => Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM);

/** The person replied STOP earlier: Twilio refuses the message, and we must not try again. */
export class OptedOut extends Error {}

export async function sendSms(env: Env, to: string, body: string): Promise<void> {
  const from = env.TWILIO_FROM ?? "";
  const form = new URLSearchParams({ To: to, Body: body, ...(from.startsWith("MG") ? { MessagingServiceSid: from } : { From: from }) });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID ?? "")}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`)}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  if (res.ok) return;
  const detail = (await res.json().catch(() => ({}))) as { code?: number; message?: string };
  if (detail.code === 21610) throw new OptedOut("replied STOP");
  throw new Error(`Twilio ${res.status}${detail.message ? `: ${detail.message}` : ""}`);
}
