import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { PageTitle, Panel } from "@/components/admin/widgets";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { useLiveQuery } from "@/lib/admin-hooks";
import { CAMPAIGN_IDEAS, fillTemplate, SMS_MAX } from "@/lib/customer-messages";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { Listing } from "@/lib/types";
import { callApi } from "./api";
import { useContractor } from "./context";
import { ChannelNotice, PaidOnly, useChannels, when } from "./useMessaging";

interface Campaign {
  id: string;
  name: string;
  channel: "email" | "sms";
  recipients: number;
  send_at: string;
  canceled_at: string | null;
}
interface Message {
  campaign_id: string;
  status: string;
}

const AGES = [
  { months: 0, label: "All past customers" },
  { months: 3, label: "Last job 3+ months ago" },
  { months: 6, label: "Last job 6+ months ago" },
  { months: 12, label: "Last job a year or more ago" },
];

function NewCampaign({ listing, onSent }: { listing: Listing; onSent: () => void }) {
  const [channel, setChannel] = useState<"email" | "sms">("email");
  const [months, setMonths] = useState(0);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sendAt, setSendAt] = useState("");
  const [count, setCount] = useState<{ key: string; n: number | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sentTimes, setSentTimes] = useState(0);
  const key = `${channel}:${months}:${sentTimes}`;

  useEffect(() => {
    let cancelled = false;
    void getSupabaseBrowser().rpc("campaign_audience_count", { p_channel: channel, p_months: months }).then(({ data, error }) => {
      if (!cancelled) setCount({ key, n: error ? null : Number(data ?? 0) });
    });
    return () => {
      cancelled = true;
    };
  }, [channel, months, key]);
  const audience = count?.key === key ? count.n : undefined;
  const tooLong = channel === "sms" && body.length > SMS_MAX;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!audience || tooLong) return;
    const timing = sendAt ? `on ${when(new Date(sendAt).toISOString())}` : "now";
    if (!window.confirm(`Send this ${channel === "sms" ? "text message" : "email"} to ${audience} ${audience === 1 ? "customer" : "customers"} ${timing}?`)) return;
    setBusy(true);
    setMsg(null);
    const { data, error } = await getSupabaseBrowser().rpc("send_customer_campaign", {
      p_name: name, p_channel: channel, p_subject: subject, p_body: body, p_months: months, p_send_at: sendAt ? new Date(sendAt).toISOString() : null,
    });
    if (error) {
      setBusy(false);
      return setMsg({ ok: false, text: /Add |Keep |Choose |No customers|limit|Featured/.test(error.message) ? error.message : "That did not work. Please try again." });
    }
    if (!sendAt) {
      // Send in batches now; whatever is left goes out on the timer.
      for (let i = 0; i < 20; i++) {
        const res = await callApi<{ more?: boolean }>("/api/reviews/send", {});
        if (res.status !== 200 || !res.data.more) break;
      }
    }
    setBusy(false);
    setMsg({ ok: true, text: `Campaign saved for ${Number(data)} ${Number(data) === 1 ? "customer" : "customers"}.` });
    setName("");
    setSubject("");
    setBody("");
    setSendAt("");
    setSentTimes((n) => n + 1);
    onSent();
  }

  const label = "block text-sm font-medium text-slate-700";
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-600">Start from:</span>
        {CAMPAIGN_IDEAS.map((idea) => (
          <button key={idea.name} type="button" onClick={() => { setName(idea.name); setSubject(idea.subject); setBody(idea.body); setChannel("email"); }}
            className="rounded-full border border-slate-300 px-3 py-1 font-semibold text-navy hover:bg-slate-50">{idea.name}</button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>Campaign name (only you see it)<input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} className={`${inputClass} mt-1`} /></label>
        <label className={label}>Send by
          <select value={channel} onChange={(e) => setChannel(e.target.value as "email" | "sms")} className={`${inputClass} mt-1`}><option value="email">Email</option><option value="sms">Text message</option></select>
        </label>
        <label className={label}>Who
          <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className={`${inputClass} mt-1`}>{AGES.map((a) => <option key={a.months} value={a.months}>{a.label}</option>)}</select>
        </label>
        <label className={label}>When (leave empty to send now)<input type="datetime-local" value={sendAt} onChange={(e) => setSendAt(e.target.value)} className={`${inputClass} mt-1`} /></label>
      </div>
      {channel === "email" && <label className={label}>Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} required maxLength={150} className={`${inputClass} mt-1`} /></label>}
      <label className={label}>Message
        <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={channel === "sms" ? 3 : 8} maxLength={4000} className={`${inputClass} mt-1`} />
        <span className={`mt-1 block text-xs ${tooLong ? "text-red-700" : "text-slate-500"}`}>You can use {"{{first_name}}"} and {"{{business_name}}"}.{channel === "sms" ? ` ${body.length}/${SMS_MAX} characters.` : ""}</span>
      </label>
      {body && (
        <p className="whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
          <span className="mb-1 block text-xs font-semibold text-slate-500">Preview</span>
          {fillTemplate(body, { first_name: "Maria", business_name: listing.business_name, job: "your project", review_link: "" })}
        </p>
      )}
      <p className="text-sm text-slate-700">
        {audience === undefined ? "Counting customers…" : audience === null ? "Customers could not be counted. Has supabase/update-2026-12-08-reviews.sql been run?"
          : <><strong className="text-navy">{audience}</strong> {audience === 1 ? "customer" : "customers"} will get this. {channel === "sms" ? "Only those marked as agreeing to texts. " : ""}Anyone who opted out, or got a campaign in the last 7 days, is left out.</>}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy || !audience || tooLong} className="!rounded-md !px-5 !py-2 text-sm">{busy && <Loader2 className="size-4 animate-spin" aria-hidden />} {sendAt ? "Schedule" : "Send"} campaign</Button>
        {msg && <span role="status" className={`text-sm ${msg.ok ? "text-green-800" : "text-red-700"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}

function Campaigns({ listing }: { listing: Listing }) {
  const supabase = getSupabaseBrowser();
  const channels = useChannels();
  const campaigns = useLiveQuery<Campaign[]>([], () => supabase.from("customer_campaigns").select("*").eq("listing_id", listing.id).order("created_at", { ascending: false }).limit(50), { key: "campaigns", intervalMs: 60_000 });
  const messages = useLiveQuery<Message[]>([], () => supabase.from("customer_messages").select("campaign_id, status").eq("listing_id", listing.id).eq("kind", "campaign").order("created_at", { ascending: false }).limit(1000), { key: "campaign-messages", intervalMs: 60_000 });
  const reload = () => {
    void campaigns.reload();
    void messages.reload();
  };
  const tally = (id: string, status: string) => messages.data.filter((m) => m.campaign_id === id && m.status === status).length;

  return (
    <>
      <PageTitle title="Customer Campaigns" description="Reconnect with past customers by email or text message. Customers are the clients on your completed projects." />
      <ChannelNotice channels={channels} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel title="New campaign"><NewCampaign listing={listing} onSent={reload} /></Panel>
        <Panel title="Your campaigns">
          {campaigns.data.length === 0 ? <p className="text-sm text-slate-500">No campaigns yet.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {campaigns.data.map((c) => (
                <li key={c.id} className="py-3">
                  <p className="flex items-start justify-between gap-2"><span className="font-semibold text-navy">{c.name}</span><span className="text-xs text-slate-500">{c.channel === "sms" ? "Text" : "Email"}</span></p>
                  <p className="text-xs text-slate-500">{when(c.send_at)} · {c.recipients} {c.recipients === 1 ? "customer" : "customers"}</p>
                  <p className="mt-1 text-xs text-slate-700">{tally(c.id, "sent")} sent · {tally(c.id, "queued")} waiting{tally(c.id, "failed") ? ` · ${tally(c.id, "failed")} failed` : ""}{c.canceled_at ? " · stopped" : ""}</p>
                  {tally(c.id, "queued") > 0 && (
                    <button type="button" className="mt-1 text-xs font-semibold text-primary hover:underline" onClick={() => void supabase.rpc("cancel_customer_messages", { p_campaign: c.id }).then(reload)}>Stop what has not gone out</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

export default function ContractorCampaigns() {
  const { listing } = useContractor();
  return <PaidOnly title="Customer Campaigns" listing={listing}>{(l) => <Campaigns listing={l} />}</PaidOnly>;
}
