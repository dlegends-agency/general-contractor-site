import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Logo } from "@/components/Logo";

export interface DashboardItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Number of things waiting on this page. */
  count?: number;
}

/** The look of a tool button in the navy top bar. */
export const barButton = "inline-flex items-center gap-1.5 border border-white/25 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white/10";

/** Signed-in layout for staff and contractors: navy top bar, a horizontal menu that stays on screen, then the page. */
export function DashboardShell({ area, label, items, root, identity, actions, children }: {
  area: string;
  /** Accessible name of the menu. */
  label: string;
  items: DashboardItem[];
  /** The overview page, highlighted only on an exact match. */
  root: string;
  identity?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen bg-surface">
      <header className="bg-navy">
        <div className="mx-auto flex max-w-[96rem] flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6">
          <Link to="/" aria-label={`${siteConfig.brand.name} home`} className="bg-white px-3 py-1.5"><Logo className="!h-9 sm:!h-11" /></Link>
          <p className="bg-primary px-2.5 py-1 text-xs font-black tracking-[0.18em] text-white uppercase">{area}</p>
          {identity && <div className="min-w-0 text-sm text-slate-300">{identity}</div>}
          <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>
        </div>
      </header>
      <nav aria-label={label} className="sticky top-0 z-30 border-b-4 border-primary bg-white shadow-sm">
        <ul className="mx-auto flex max-w-[96rem] overflow-x-auto px-2 sm:px-4 xl:flex-wrap">
          {items.map(({ href, label: text, icon: Icon, count }) => {
            const active = href === root ? pathname === href : pathname.startsWith(href);
            return (
              <li key={href} className="shrink-0">
                <Link to={href} aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2 px-3 py-3 text-sm font-bold whitespace-nowrap ${active ? "bg-navy text-white" : "text-navy hover:bg-blue-50"}`}>
                  <Icon className="size-4" aria-hidden /> {text}
                  {!!count && <span className="rounded-full bg-emergency px-1.5 py-0.5 text-[0.75rem] leading-none font-bold text-white tabular-nums" aria-label={`${count} waiting`}>{count > 99 ? "99+" : count}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <main className="mx-auto min-w-0 max-w-[96rem] px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
