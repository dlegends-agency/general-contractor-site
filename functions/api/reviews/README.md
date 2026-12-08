# functions/api/reviews

Review requests and customer campaigns. Sending logic is in `../../_lib/customers.ts` (email through Resend, texts through Twilio in `../../_lib/sms.ts`); rules and queue are in `supabase/update-2026-12-08-reviews.sql`.

- `send.ts`: `POST /api/reviews/send` (signed-in owner). Sends that business's due messages; `{ check: true }` reports which channels are set up.
- `go.ts`: `GET /api/reviews/go?t=` records the click and redirects to Google's review form.
- `unsubscribe.ts`: `GET` shows a confirm button, `POST` opts the address out.
- `../notify/customers.ts`: `POST /api/notify/customers` (`X-Notify-Secret`), the timer's entry point.

Test: `npm run test:reviews` and `node supabase/tests/reviews.test.mjs`.
