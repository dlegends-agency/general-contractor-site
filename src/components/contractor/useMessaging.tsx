// Shared by the Review Requests and Customer Campaigns pages.
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { PageTitle, Panel } from "@/components/admin/widgets";
import { buttonClass } from "@/components/ui/Button";
import { isFeatured } from "@/lib/plans";
import type { Listing } from "@/lib/types";
import { callApi } from "./api";

export interface Channels {
  email: boolean;
  sms: boolean;
}

/** Which channels the site can send on. null while asking. */
export function useChannels(): Channels | null {
  const [channels, setChannels] = useState<Channels | null>(null);
  useEffect(() => {
    let cancelled = false;
    void callApi<Partial<Channels>>("/api/reviews/send", { check: true }).then((res) => {
      if (!cancelled) setChannels({ email: res.data.email === true, sms: res.data.sms === true });
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return channels;
}

export function ChannelNotice({ channels }: { channels: Channels | null }) {
  if (!channels || (channels.email && channels.sms)) return null;
  const off = !channels.email && !channels.sms ? "Email and text messages are" : channels.email ? "Text messages are" : "Email is";
  return <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{off} not switched on for this site yet. Anything you set up is saved and waits until it is. Please contact us.</p>;
}

/** Connected and on a paid plan, or an explanation of what is missing. */
export function PaidOnly({ title, listing, children }: { title: string; listing: Listing | null; children: (listing: Listing) => ReactNode }) {
  if (listing && isFeatured(listing)) return <>{children(listing)}</>;
  return (
    <>
      <PageTitle title={title} />
      <Panel title={listing ? "A Featured plan feature" : "Not connected yet"}>
        <p className="text-sm text-slate-700">{listing ? "Ask customers for Google reviews and stay in touch with past customers by email and text message." : "Connect your business on the dashboard first."}</p>
        <Link to={listing ? "/contractor/billing" : "/contractor"} className={`${buttonClass("primary")} mt-3`}>{listing ? "See plans" : "Go to dashboard"}</Link>
      </Panel>
    </>
  );
}

export const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export const STATUS_STYLE: Record<string, string> = {
  queued: "bg-sky-100 text-sky-900",
  sent: "bg-green-100 text-green-900",
  failed: "bg-red-100 text-red-800",
  canceled: "bg-slate-200 text-slate-600",
  skipped: "bg-slate-200 text-slate-600",
};
