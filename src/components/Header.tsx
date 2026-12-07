import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Phone, UserRound } from "lucide-react";
import { siteConfig, type NavItem } from "@/config/site";
import { Logo } from "@/components/Logo";
import { OpenFormButton } from "@/components/OpenFormButton";
import { MobileNavigation } from "@/components/MobileNavigation";
import { buttonClass } from "@/components/ui/Button";
import { getSupabaseBrowser } from "@/lib/supabase";
import { useSignedIn } from "@/lib/use-signed-in";

/** Two tiers: a brand row with the account actions, then a navy menu bar that stays on screen while scrolling. */
export function Header() {
  const { nav, contact } = siteConfig;
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  // "My Requests" is only for people who are signed in.
  const items: NavItem[] = signedIn ? [...nav, { label: "My Requests", href: "/account" }] : nav;

  async function logout() {
    await getSupabaseBrowser().auth.signOut();
    navigate("/");
  }
  const isActive = (href: string) => (href.includes("#") ? pathname === "/" && hash === href.slice(1) : href === "/" ? pathname === "/" && !hash : pathname.startsWith(href));
  const account = "hidden items-center gap-1.5 px-2 text-sm font-semibold text-navy hover:text-primary md:inline-flex";

  return (
    <>
      <header className="sticky top-0 z-40 bg-white xl:static">
        <div className="mx-auto flex max-w-site items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 sm:py-2.5 xl:py-4">
          <Link to="/" className="shrink-0" aria-label={`${siteConfig.brand.name} home`}><Logo className="!h-9 sm:!h-14 xl:!h-24" /></Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {contact.phone && contact.phoneHref && (
              <a href={contact.phoneHref} className={account}><Phone className="size-4" aria-hidden /> {contact.phone}</a>
            )}
            {signedIn ? (
              <button type="button" onClick={logout} className={account}>Logout</button>
            ) : (
              <Link to="/account/login" className={account}><UserRound className="size-4" aria-hidden /> Login</Link>
            )}
            <span className="hidden lg:block"><Link to="/directory/add" className={buttonClass("secondary", "!border-2 !border-navy !py-2 text-sm")}>List your business</Link></span>
            <OpenFormButton ariaLabel="Get matched with a contractor" className="!px-3 !py-2.5 text-sm whitespace-nowrap sm:!px-5">
              <span className="sm:hidden">Find Help</span><span className="hidden sm:inline">Get Matched</span> <ArrowRight className="hidden size-4 sm:block" aria-hidden />
            </OpenFormButton>
            <MobileNavigation items={items} signedIn={signedIn} onLogout={logout} />
          </div>
        </div>
      </header>
      <nav aria-label="Primary" className="sticky top-0 z-40 hidden border-b-4 border-primary bg-navy xl:block">
        <ul className="mx-auto flex max-w-site px-6">
          {items.map((item) => (
            <li key={item.href}>
              <Link to={item.href} aria-current={isActive(item.href) ? "page" : undefined}
                className={`block px-5 py-3 text-sm font-bold tracking-wide whitespace-nowrap uppercase transition-colors ${isActive(item.href) ? "bg-primary text-white" : "text-slate-200 hover:bg-white/10 hover:text-white"}`}>
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
