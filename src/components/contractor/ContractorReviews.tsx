import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Loader2 } from "lucide-react";
import { PageTitle, Panel } from "@/components/admin/widgets";
import { GoogleReviewCards, GoogleSummary, useGoogleReviews } from "@/components/directory/GoogleReviewList";
import { Button, buttonClass } from "@/components/ui/Button";
import { isFeatured } from "@/lib/plans";
import { ConnectGoogle } from "./ConnectGoogle";
import { useContractor } from "./context";

export default function ContractorReviews() {
  const { listing, reload } = useContractor();
  const paid = listing ? isFeatured(listing) : false;
  const connected = Boolean(listing?.google_place_id);
  const published = listing?.status === "published";
  const { data, loading, unavailable } = useGoogleReviews(listing?.slug, paid && connected && published);
  const [copied, setCopied] = useState(false);

  if (!listing) {
    return (
      <>
        <PageTitle title="Google Reviews" />
        <Panel title="Not connected yet"><p className="text-sm text-slate-700">Connect your business on the <Link to="/contractor" className="font-semibold text-primary underline">dashboard</Link> first.</p></Panel>
      </>
    );
  }

  return (
    <>
      <PageTitle title="Google Reviews" />
      <p className="mb-5 max-w-3xl text-sm text-slate-600">
        The real rating and reviews from your Google Business Profile. They show here and on your listing page exactly as Google has them. To reply to a review, use your Google Business Profile.
      </p>
      {!paid ? (
        <Panel title="A Featured plan feature">
          <p className="text-sm text-slate-700">Show your Google reviews on your listing, and ask customers for new ones automatically.</p>
          <Link to="/contractor/billing" className={`${buttonClass("primary")} mt-3`}>See plans</Link>
        </Panel>
      ) : (
        <div className="space-y-6">
          <Panel title="Your Google listing"><div className="-mt-4"><ConnectGoogle listing={listing} reload={reload} /></div></Panel>
          {connected && (
            <Panel title="Reviews">
              {!published ? <p className="text-sm text-slate-600">Reviews appear once your listing is published.</p>
                : loading ? <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" aria-hidden /> Asking Google…</p>
                : unavailable || !data ? <p className="text-sm text-slate-600">Google reviews could not be loaded right now. If this keeps happening, please contact us.</p>
                : (
                  <>
                    <div className="mb-4"><GoogleSummary data={data} /></div>
                    {data.writeUrl && (
                      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
                        <p className="min-w-0 flex-1 text-sm text-slate-700"><span className="font-semibold text-navy">Your review link</span><br /><span className="break-all text-xs">{data.writeUrl}</span></p>
                        <Button variant="secondary" className="!rounded-md !px-4 !py-1.5 text-sm" onClick={() => void navigator.clipboard.writeText(data.writeUrl ?? "").then(() => setCopied(true))}>
                          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? "Copied" : "Copy"}
                        </Button>
                      </div>
                    )}
                    <GoogleReviewCards data={data} />
                  </>
                )}
            </Panel>
          )}
          <p className="text-sm text-slate-600">Want more reviews? <Link to="/contractor/review-requests" className="font-semibold text-primary underline">Set up automatic review requests</Link>.</p>
        </div>
      )}
    </>
  );
}
