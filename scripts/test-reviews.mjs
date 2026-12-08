// Offline test of Google review parsing and of sending review requests and campaigns (all network calls faked).
import assert from "node:assert/strict";
import { parseReviews, writeReviewUrl } from "../functions/_lib/google.ts";
import { renderCustomer, sendDueMessages } from "../functions/_lib/customers.ts";

const reviews = parseReviews({ reviews: [
  { rating: 5, text: { text: "Great deck" }, relativePublishTimeDescription: "a week ago", authorAttribution: { displayName: "Sam P", uri: "https://www.google.com/maps/contrib/1", photoUri: "https://lh3.googleusercontent.com/a/x" } },
  { rating: 4, authorAttribution: { displayName: "Lee", uri: "javascript:alert(1)" } },
  { rating: 9, authorAttribution: { displayName: "Bad" } },
  { rating: 3 },
] });
assert.equal(reviews.length, 2);
assert.equal(reviews[0].text, "Great deck");
assert.equal(reviews[1].authorUrl, null, "only Google links are kept");
assert.deepEqual(parseReviews({}), []);
assert.equal(writeReviewUrl("ChIJ abc"), "https://search.google.com/local/writereview?placeid=ChIJ%20abc");

const base = { id: "1", channel: "email", kind: "review_request", recipient: "jane@x.com", recipient_name: "Jane Doe", token: "t-1", subject: null, body: null, job: "Deck", business_name: "Acme <Builders>", business_address: "1 Main, Austin, Texas", reply_to: "acme@x.com" };
const mail = renderCustomer(base, "https://site.test");
assert.equal(mail.subject, "How did we do, Jane?");
assert.ok(mail.text.includes("https://site.test/api/reviews/go?t=t-1") && mail.text.includes("/api/reviews/unsubscribe?t=t-1"));
assert.ok(mail.html.includes("Leave a Google review") && !mail.html.includes("<Builders>"), "user text is escaped");
const custom = renderCustomer({ ...base, body: "Thanks {{first_name}} for the {{ job }}." }, "https://site.test");
assert.ok(custom.text.startsWith("Thanks Jane for the Deck.\n\nhttps://site.test/api/reviews/go"), "the link is added when the template forgot it");
const text = renderCustomer({ ...base, channel: "sms", kind: "campaign", body: "Hi {{first_name}}!" }, "https://site.test");
assert.equal(text.text, "Acme <Builders>: Hi Jane!\nReply STOP to opt out.");

const calls = [];
globalThis.fetch = async (url, init) => {
  const body = typeof init?.body === "string" && init.body.startsWith("{") ? JSON.parse(init.body) : init?.body;
  calls.push({ url: String(url), body });
  if (String(url).endsWith("rpc/claim_customer_messages")) return Response.json([base, { ...base, id: "2", channel: "sms", recipient: "+15125550100" }, { ...base, id: "3", channel: "sms", recipient: "+15125550101" }]);
  if (String(url).includes("api.twilio.com")) return new URLSearchParams(init.body).get("To") === "+15125550101" ? Response.json({ code: 21610 }, { status: 400 }) : Response.json({}, { status: 201 });
  return Response.json({ id: "ok" });
};
const env = { VITE_SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "k", RESEND_API_KEY: "r", NOTIFY_FROM_EMAIL: "Hub <no-reply@site.test>", TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "x", TWILIO_FROM: "+15125559999" };
const result = await sendDueMessages(env, "https://site.test", null);
assert.deepEqual(result, { ok: true, sent: 2, failed: 0, more: false });
const finish = calls.at(-1).body;
assert.deepEqual([finish.p_sent, finish.p_optout], [["1", "2"], ["3"]], "a STOP reply is recorded as an opt-out");
assert.deepEqual(calls[0].body.p_channels, ["email", "sms"]);
calls.length = 0;
await sendDueMessages({ ...env, TWILIO_FROM: undefined }, "https://site.test", "L1");
assert.deepEqual([calls[0].body.p_channels, calls[0].body.p_listing], [["email"], "L1"], "without Twilio, texts are not claimed");

console.log("review sending tests passed");
