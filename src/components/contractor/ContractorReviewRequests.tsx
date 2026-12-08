import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { PageTitle, Panel, StatStrip } from "@/components/admin/widgets";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { useLiveQuery } from "@/lib/admin-hooks";
import { DEFAULT_REVIEW, PLACEHOLDERS, SMS_MAX } from "@/lib/customer-messages";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { Listing } from "@/lib/types";
import { useContractor } from "./context";
import { ChannelNotice, PaidOnly, STATUS_STYLE, useChannels, when } from "./useMessaging";

interface Settings {
  auto_request: boolean;
  use_email: boolean;
  use_sms: boolean;
  delay_hours: number;
  reminder_days: number;
  email_subject: string | null;
  email_body: string | null;
  sms_body: string | null;
}
const DEFAULTS: Settings = { auto_request: false, use_email: true, use_sms: false, delay_hours: 24, reminder_days: 3, email_subject: null, email_body: null, sms_body: null };

interface Row {
  id: string;
  kind: "review_request" | "review_reminder";
  channel: "email" | "sms";
  recipient: string;
  recipient_name: string | null;
  status: string;
  send_at: string;
  sent_at: string | null;
  clicked_at: string | null;
  last_error: string | null;
}

function SettingsForm({ listing, initial, onSaved }: { listing: Listing; initial: Settings; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    // Wording left as the default is stored as empty, so it follows the default.
    const text = (key: keyof typeof DEFAULT_REVIEW) => {
      const v = String(f.get(key) ?? "").replace(/\r\n/g, "\n").trim();
      return v && v !== DEFAULT_REVIEW[key] ? v : null;
    };
    setBusy(true);
    setMsg(null);
    const { error } = await getSupabaseBrowser().from("review_settings").upsert({
      listing_id: listing.id,
      auto_request: f.get("auto") === "on",
      use_email: f.get("use_email") === "on",
      use_sms: f.get("use_sms") === "on",
      delay_hours: Number(f.get("delay")),
      reminder_days: Number(f.get("reminder")),
      email_subject: text("email_subject"),
      email_body: text("email_body"),
      sms_body: text("sms_body"),
      updated_at: new Date().toISOString(),
    });
    setBusy(false);
    setMsg(error ? "That did not save. Please try again." : "Saved.");
    if (!error) onSaved();
  }
  const label = "block text-sm font-medium text-slate-700";
  const check = "flex items-center gap-2 text-sm text-slate-800";
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4">
      <label className={`${check} font-semibold`}><input type="checkbox" name="auto" defaultChecked={initial.auto_request} className="size-4" /> Ask for a review automatically when I mark a job completed</label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>Send
          <select name="delay" defaultValue={initial.delay_hours} className={`${inputClass} mt-1`}>
            <option value={0}>Right away</option><option value={2}>After 2 hours</option><option value={24}>The next day</option><option value={72}>After 3 days</option><option value={168}>After a week</option>
          </select>
        </label>
        <label className={label}>One reminder, if the link was not opened
          <select name="reminder" defaultValue={initial.reminder_days} className={`${inputClass} mt-1`}>
            <option value={0}>No reminder</option><option value={3}>3 days later</option><option value={7}>A week later</option><option value={14}>Two weeks later</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-5">
        <label className={check}><input type="checkbox" name="use_email" defaultChecked={initial.use_email} className="size-4" /> By email</label>
        <label className={check}><input type="checkbox" name="use_sms" defaultChecked={initial.use_sms} className="size-4" /> By text message (only customers who agreed)</label>
      </div>
      <p className="text-xs text-slate-500">You can use {PLACEHOLDERS}. The review link and a way to stop are added if you leave them out.</p>
      <label className={label}>Email subject<input name="email_subject" maxLength={150} defaultValue={initial.email_subject ?? DEFAULT_REVIEW.email_subject} className={`${inputClass} mt-1`} /></label>
      <label className={label}>Email message<textarea name="email_body" rows={8} maxLength={4000} defaultValue={initial.email_body ?? DEFAULT_REVIEW.email_body} className={`${inputClass} mt-1`} /></label>
      <label className={label}>Text message<textarea name="sms_body" rows={3} maxLength={SMS_MAX} defaultValue={initial.sms_body ?? DEFAULT_REVIEW.sms_body} className={`${inputClass} mt-1`} /></label>
      <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">Google&apos;s rules: ask every customer the same way, not only the happy ones, and never offer a discount or gift for a review.</p>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy} className="!rounded-md !px-5 !py-2 text-sm">{busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Save settings</Button>
        <span role="status" className="text-sm text-slate-600">{msg}</span>
      </div>
    </form>
  );
}

function Requests({ listing }: { listing: Listing }) {
  const supabase = getSupabaseBrowser();
  const channels = useChannels();
  const settings = useLiveQuery<Settings[]>([], () => supabase.from("review_settings").select("*").eq("listing_id", listing.id), { key: "review-settings", intervalMs: 300_000 });
  const history = useLiveQuery<Row[]>([], () => supabase.from("customer_messages").select("*").eq("listing_id", listing.id).neq("kind", "campaign").order("created_at", { ascending: false }).limit(200), { key: "review-messages", intervalMs: 60_000 });
  // The form takes its starting values once, so wait for the saved ones before drawing it.
  const [waited, setWaited] = useState(false);
  if (!waited && !settings.loading) setWaited(true);

  const requests = history.data.filter((r) => r.kind === "review_request");
  const cancel = async (id: string) => {
    await supabase.rpc("cancel_customer_messages", { p_message: id });
    void history.reload();
  };

  return (
    <>
      <PageTitle title="Review Requests" description="Ask customers for a Google review after a job. Customers come from the client details on your projects." />
      <ChannelNotice channels={channels} />
      {!listing.google_place_id && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <Link to="/contractor/reviews" className="font-semibold underline">Connect your Google listing</Link> first. Requests need it to send customers to the right place.
        </p>
      )}
      {settings.error ? (
        <Panel title="Not available yet"><p className="text-sm text-slate-700">Review requests could not be loaded. Has supabase/update-2026-12-08-reviews.sql been run?</p></Panel>
      ) : (
        <div className="space-y-6">
          <StatStrip items={[
            { label: "Waiting to send", value: requests.filter((r) => r.status === "queued").length },
            { label: "Sent", value: requests.filter((r) => r.status === "sent").length },
            { label: "Review link opened", value: requests.filter((r) => r.clicked_at).length, tone: "good" },
          ]} />
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <Panel title="Settings">
              {waited ? <SettingsForm listing={listing} initial={settings.data[0] ?? DEFAULTS} onSaved={() => void settings.reload()} /> : <p className="text-sm text-slate-500">Loading…</p>}
            </Panel>
            <Panel title="Recent requests">
              {history.data.length === 0 ? <p className="text-sm text-slate-500">Nothing yet. Mark a job completed, or press &ldquo;Request a review&rdquo; on a completed project.</p> : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {history.data.slice(0, 50).map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-2 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold text-navy">{r.recipient_name || r.recipient}</span>
                        <span className="block truncate text-xs text-slate-500">{r.kind === "review_reminder" ? "Reminder" : "Request"} by {r.channel === "sms" ? "text" : "email"} to {r.recipient} · {r.status === "sent" && r.sent_at ? when(r.sent_at) : `due ${when(r.send_at)}`}{r.last_error ? ` · ${r.last_error}` : ""}</span>
                      </span>
                      {r.clicked_at && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Opened</span>}
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLE[r.status] ?? ""}`}>{r.status}</span>
                      {r.status === "queued" && <button type="button" onClick={() => void cancel(r.id)} className="text-xs font-semibold text-primary hover:underline">Cancel</button>}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}

export default function ContractorReviewRequests() {
  const { listing } = useContractor();
  return <PaidOnly title="Review Requests" listing={listing}>{(l) => <Requests listing={l} />}</PaidOnly>;
}
