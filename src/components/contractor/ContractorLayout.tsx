import { ShareListing } from "./ShareListing";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { BarChart3, BookmarkCheck, ClipboardList, CreditCard, ExternalLink, FileCheck2, LayoutDashboard, Loader2, LogOut, MessageSquare, Search, Settings, Sparkles, ThumbsUp, UserCog, Users } from "lucide-react";
import { barButton, DashboardShell, type DashboardItem } from "@/components/DashboardShell";
import { planName } from "@/config/pricing";
import { activePlan } from "@/lib/plans";
import { useContractorCounts } from "@/lib/use-contractor-counts";
import { useUnreadMessages } from "@/lib/use-unread-messages";
import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/supabase";
import type { Listing, ListingBilling, ListingClaim } from "@/lib/types";
import { usePageMeta } from "@/lib/use-page-meta";
import { AssistantBubble } from "./AssistantBubble";
import { ContractorContext, type ContractorState } from "./context";

type BadgeKey = "newUnlocked" | "newOpportunities" | "messages";
interface NavLeaf {
  href: string;
  label: string;
  icon: typeof Users;
  badge?: BadgeKey;
}
/** A menu item, or a dropdown of items when it has children. */
interface NavItem extends NavLeaf {
  children?: NavLeaf[];
}

/** The menu, grouped by what you do there. A number on an item is something waiting for you. */
const groups: { title: string; items: NavItem[] }[] = [
  {
    title: "Work",
    items: [
      { href: "/contractor", label: "Dashboard", icon: LayoutDashboard },
      {
        href: "/contractor/leads", label: "Opportunities", icon: Users, badge: "newUnlocked",
        children: [
          { href: "/contractor/leads", label: "Discover Opportunities", icon: Search },
          { href: "/contractor/my-leads", label: "My Leads", icon: BookmarkCheck, badge: "newUnlocked" },
        ],
      },
      { href: "/contractor/projects", label: "My Projects", icon: ClipboardList },
      { href: "/contractor/bid-preparation", label: "Bid Preparation", icon: FileCheck2 },
      { href: "/contractor/messages", label: "My Messages", icon: MessageSquare, badge: "messages" },
      { href: "/contractor/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    title: "My business",
    items: [
      { href: "/contractor/business", label: "Company Profile", icon: UserCog },
      { href: "/contractor/recommendations", label: "Recommendations", icon: ThumbsUp },
      { href: "/contractor/billing", label: "Subscription & Billing", icon: CreditCard },
    ],
  },
  { title: "Account", items: [{ href: "/contractor/account", label: "Account Settings", icon: Settings }] },
];

type Loaded = Omit<ContractorState, "reload">;

/** Sign-in guard, data loading and navigation for contractor accounts. Access to data is enforced by RLS in Supabase. */
export default function ContractorLayout() {
  usePageMeta({ title: "Contractor dashboard | Texas Contractor Hub", noindex: true });
  const navigate = useNavigate();
  const [state, setState] = useState<Loaded | null>(null);
  const unread = useUnreadMessages().business;
  const counts = useContractorCounts(Boolean(state?.listing));

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowser();
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return navigate("/contractor/login", { replace: true });

    const { data: owner } = await supabase.from("listing_owners").select("listing_id, notify_email").limit(1).maybeSingle();
    const ownerRow = owner as { listing_id: string; notify_email?: boolean } | null;
    const listingId = ownerRow?.listing_id;
    const [listing, billing, claims, trialRow] = await Promise.all([
      listingId ? supabase.from("listings").select("*").eq("id", listingId).maybeSingle() : Promise.resolve({ data: null }),
      listingId ? supabase.from("listing_billing").select("*").eq("listing_id", listingId).maybeSingle() : Promise.resolve({ data: null }),
      supabase.from("listing_claims").select("*").order("created_at", { ascending: false }).limit(1),
      // No row (or the table not created yet) simply means there is no trial to show.
      listingId ? supabase.from("listing_trials").select("ends_at, free_unlock_at").eq("listing_id", listingId).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const t = trialRow.data as { ends_at: string; free_unlock_at: string | null } | null;
    setState({
      email: user.email ?? "",
      notifyEmail: ownerRow?.notify_email ?? true,
      listing: (listing.data as Listing | null) ?? null,
      billing: (billing.data as ListingBilling | null) ?? null,
      claim: ((claims.data as ListingClaim[] | null) ?? [])[0] ?? null,
      trial: t ? { endsAt: t.ends_at, daysLeft: Math.max(0, Math.ceil((new Date(t.ends_at).getTime() - Date.now()) / 86_400_000)), freeUnlock: !t.free_unlock_at } : null,
    });
  }, [navigate]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
    void load();
  }, [load]);

  const value = useMemo<ContractorState | null>(() => (state ? { ...state, reload: load } : null), [state, load]);

  async function signOut() {
    await getSupabaseBrowser().auth.signOut();
    navigate("/contractor/login", { replace: true });
  }

  if (!isSupabaseConfigured) return <p className="p-8 text-slate-600">Accounts are not available yet (Supabase is not configured).</p>;
  if (!value) {
    return (
      <p className="flex items-center gap-2 p-8 text-slate-600">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
      </p>
    );
  }

  const listing = value.listing;
  const published = listing?.status === "published";
  const badgeCount = (b?: BadgeKey) => (b === "messages" ? unread : b ? counts[b] : 0);
  // A group with children becomes its two pages, side by side in the menu.
  const items: DashboardItem[] = groups.flatMap((g) => g.items.flatMap((i) => i.children ?? [i])).map((i) => ({ href: i.href, label: i.label, icon: i.icon, count: badgeCount(i.badge) }));

  return (
    <ContractorContext.Provider value={value}>
      <DashboardShell area="Contractor" label="Contractor" root="/contractor" items={items}
        identity={listing && (
          <>
            <p className="truncate font-bold text-white">{listing.business_name}</p>
            <p className="truncate text-xs">{planName(activePlan(listing))} plan · {published ? "Live" : listing.status} · {value.email}</p>
          </>
        )}
        actions={
          <>
            {listing && activePlan(listing) === "free" && (
              <Link to="/contractor/billing" className="inline-flex items-center gap-1.5 bg-primary px-3 py-1.5 text-sm font-bold text-white hover:bg-primary-dark">
                <Sparkles className="size-4" aria-hidden /> Go Featured
              </Link>
            )}
            {listing && published && <Link to={`/directory/${listing.slug}`} className={barButton}><ExternalLink className="size-4" aria-hidden /> View my listing</Link>}
            {listing && published && <ShareListing slug={listing.slug} name={listing.business_name} className={barButton} />}
            <button type="button" onClick={signOut} className={barButton}><LogOut className="size-4" aria-hidden /> Sign out</button>
          </>
        }>
        <TrialBanner trial={value.trial} billing={value.billing} />
        <Outlet />
      </DashboardShell>
      <AssistantBubble />
    </ContractorContext.Provider>
  );
}

/** What is left of the sign-up offer. Hidden once the business subscribes, or when the trial is over and the free unlock is used. */
function TrialBanner({ trial, billing }: Pick<ContractorState, "trial" | "billing">) {
  const subscribed = ["active", "trialing", "past_due"].includes(billing?.status ?? "");
  if (!trial || (trial.daysLeft === 0 && !trial.freeUnlock) || subscribed) return null;
  return (
    <p role="status" className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-slate-800">
      <Sparkles className="size-4 shrink-0 text-amber-600" aria-hidden />
      {trial.daysLeft > 0
        ? <strong className="text-navy">Free Featured trial: {trial.daysLeft} {trial.daysLeft === 1 ? "day" : "days"} left (ends {new Date(trial.endsAt).toLocaleDateString()}).</strong>
        : <strong className="text-navy">Your free Featured trial has ended.</strong>}
      {trial.freeUnlock && <span>You have 1 free unlock for a <Link to="/contractor/leads" className="font-semibold text-primary underline">building permit or government bid</Link>.</span>}
      <Link to="/contractor/billing" className="font-semibold text-primary underline">{trial.daysLeft > 0 ? "Keep Featured" : "Choose a plan"}</Link>
    </p>
  );
}
