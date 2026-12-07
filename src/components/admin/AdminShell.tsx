import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { Activity, BarChart3, CalendarClock, Settings, Building2, ClipboardCheck, ExternalLink, FileText, Landmark, HardHat, MessageSquare, LayoutDashboard, Loader2, LogOut, Users, Mail, UserCog } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { barButton, DashboardShell, type DashboardItem } from "@/components/DashboardShell";
import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/supabase";
import { useAdminCounts } from "@/lib/use-admin-counts";

type BadgeKey = "newLeads" | "newMessages" | "directory";
interface NavItem {
  href: string;
  label: string;
  icon: typeof Users;
  badge?: BadgeKey;
}

/** The menu, grouped by what you do there. A number on an item is work waiting for you. */
const groups: { title: string; items: NavItem[] }[] = [
  {
    title: "Run the business",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/leads", label: "Leads", icon: Users, badge: "newLeads" },
      { href: "/admin/messages", label: "Messages", icon: MessageSquare, badge: "newMessages" },
      { href: "/admin/listings", label: "Directory", icon: Building2, badge: "directory" },
    ],
  },
  {
    title: "Lead sources",
    items: [
      { href: "/admin/permits", label: "Permits", icon: HardHat },
      { href: "/admin/bids", label: "Government bids", icon: Landmark },
      { href: "/admin/schedule", label: "Schedule", icon: CalendarClock },
    ],
  },
  {
    title: "Grow",
    items: [
      { href: "/admin/campaigns", label: "Campaigns", icon: Mail },
      { href: "/admin/blog", label: "Blog", icon: FileText },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/admin/seo-audit", label: "SEO Audit", icon: ClipboardCheck },
    ],
  },
  { title: "System", items: [{ href: "/admin/logs", label: "Logs", icon: Activity }, { href: "/admin/team", label: "Team", icon: UserCog }, { href: "/admin/account", label: "Account settings", icon: Settings }] },
];

type State = "loading" | "unconfigured" | "forbidden" | "ready";

/** Auth + admin guard and navigation. Real access control is enforced by RLS in Supabase. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [state, setState] = useState<State>("loading");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const counts = useAdminCounts();
  const badges: Record<BadgeKey, number> = { newLeads: counts.newLeads, newMessages: counts.newMessages, directory: counts.pendingListings + counts.pendingClaims };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time auth check
      setState("unconfigured");
      return;
    }
    const supabase = getSupabaseBrowser();
    (async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) return navigate("/admin/login", { replace: true });
      setEmail(user.email ?? "");
      const given = (user.user_metadata as Record<string, unknown> | undefined)?.full_name;
      setName(typeof given === "string" ? given : "");
      const { data: row } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
      setState(row ? "ready" : "forbidden");
    })();
  }, [navigate]);

  // Saving the admin's information (Account settings) updates the name shown in the menu straight away.
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const { data } = getSupabaseBrowser().auth.onAuthStateChange((event, session) => {
      if (event !== "USER_UPDATED") return;
      const given = (session?.user.user_metadata as Record<string, unknown> | undefined)?.full_name;
      setName(typeof given === "string" ? given : "");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function signOut() {
    await getSupabaseBrowser().auth.signOut();
    navigate("/admin/login", { replace: true });
  }

  if (state === "loading") {
    return (
      <p className="flex items-center gap-2 p-8 text-slate-600">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
      </p>
    );
  }
  if (state !== "ready") {
    return (
      <div className="mx-auto max-w-xl p-8">
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-6 text-sm text-orange-900">
          {state === "unconfigured" ? (
            "Supabase is not configured. Add the environment variables and restart."
          ) : (
            <>
              <strong>{email}</strong> is signed in but is not an admin. Add the user to <code>admin_users</code> (see supabase/schema.sql).
              <div className="mt-3"><Button variant="secondary" onClick={signOut}>Sign out</Button></div>
            </>
          )}
        </div>
      </div>
    );
  }

  const items: DashboardItem[] = groups.flatMap((g) => g.items).map((i) => ({ href: i.href, label: i.label, icon: i.icon, count: i.badge ? badges[i.badge] : 0 }));

  return (
    <DashboardShell area="Admin" label="Admin" root="/admin" items={items}
      identity={<>{name && <p className="truncate font-bold text-white">{name}</p>}<p className="truncate text-xs">{email}</p></>}
      actions={
        <>
          <Link to="/" target="_blank" className={barButton}><ExternalLink className="size-4" aria-hidden /> View site</Link>
          <button type="button" onClick={signOut} className={barButton}><LogOut className="size-4" aria-hidden /> Sign out</button>
        </>
      }>
      {children}
    </DashboardShell>
  );
}
