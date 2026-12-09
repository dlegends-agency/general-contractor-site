import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Phone, UserRound } from "lucide-react";
import { siteConfig, type NavItem } from "@/config/site";
import { Logo } from "@/components/Logo";
import { OpenFormButton } from "@/components/OpenFormButton";
import { MobileNavigation } from "@/components/MobileNavigation";
import { getSupabaseBrowser } from "@/lib/supabase";
import { useSignedIn } from "@/lib/use-signed-in";

/** A slim account bar, then one sticky row: logo, menu and the main action. */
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
  const isActive = (href: string) => (href.includes("#") ? pathname === href.split("#")[0] && hash === `#${href.split("#")[1]}` : href === "/" ? pathname === "/" && !hash : pathname.startsWith(href));
  const utility = "inline-flex items-center gap-1.5 text-slate-200 hover:text-white";
  // The logo already links home.
  const menu = items.filter((item) => item.href !== "/");

  return (
    <>
      <div className="hidden bg-navy text-xs font-medium md:block">
        <div className="mx-auto flex max-w-site items-center justify-between gap-4 px-6 py-2">
          <p className="text-slate-300">Connecting Texans with independent local contractors</p>
          <div className="flex items-center gap-6">
            {contact.phone && contact.phoneHref && (
              <a href={contact.phoneHref} className={utility}><Phone className="size-3.5" aria-hidden /> {contact.phone}</a>
            )}
            <Link to="/directory/add" className={utility}>List your business</Link>
            {signedIn ? (
              <button type="button" onClick={logout} className={utility}>Logout</button>
            ) : (
              <Link to="/account/login" className={utility}><UserRound className="size-3.5" aria-hidden /> Sign in</Link>
            )}
          </div>
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-site items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6">
          <Link to="/" className="shrink-0" aria-label={`${siteConfig.brand.name} home`}><Logo className="!h-9 sm:!h-12" /></Link>
          <nav aria-label="Primary" className="hidden self-stretch xl:flex">
            <ul className="flex items-stretch gap-7">
              {menu.map((item) => (
                <li key={item.href} className="flex">
                  <Link to={item.href} aria-current={isActive(item.href) ? "page" : undefined}
                    className={`-my-3 flex items-center border-b-2 pt-0.5 text-sm font-medium whitespace-nowrap transition-colors ${isActive(item.href) ? "border-primary text-primary" : "border-transparent text-slate-700 hover:text-navy"}`}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <OpenFormButton ariaLabel="Get matched with a contractor" className="!px-3 !py-2.5 text-sm whitespace-nowrap sm:!px-5">
              <span className="sm:hidden">Find Help</span><span className="hidden sm:inline">Get matched</span> <ArrowRight className="hidden size-4 sm:block" aria-hidden />
            </OpenFormButton>
            <MobileNavigation items={items} signedIn={signedIn} onLogout={logout} />
          </div>
        </div>
      </header>
    </>
  );
}
