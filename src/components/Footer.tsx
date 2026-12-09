import { Link } from "react-router-dom";
import { ArrowRight, Mail, MapPin, MessageSquare, Phone } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Logo } from "@/components/Logo";
import { CopyrightYear } from "@/components/CopyrightYear";
import { OpenFormButton } from "@/components/OpenFormButton";
import { servicePages, servicePath } from "@/config/serviceContent";
import { locations } from "@/config/locations";

const company = [
  { label: "How It Works", href: "/about#how-it-works" },
  { label: "FAQ", href: "/about#faq" },
  { label: "About Us", href: "/about" },
  { label: "Contractor Directory", href: "/directory" },
  { label: "List Your Business", href: "/directory/add" },
  { label: "Pricing for Contractors", href: "/pricing" },
  { label: "Contractor Login", href: "/contractor/login" },
  { label: "Blog", href: "/blog" },
];

export function Footer() {
  const { brand, contact, legal } = siteConfig;
  const heading = "border-b border-white/15 pb-3 text-sm font-bold tracking-[0.15em] text-white uppercase";
  const link = "inline-block py-1 text-sm text-slate-300 hover:text-white";
  const icon = "mt-0.5 size-4 shrink-0 text-accent";
  return (
    <footer className="bg-navy text-white">
      <div className="mx-auto max-w-site px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-5 border-b border-white/15 py-10 md:flex-row md:items-center">
          <div>
            <p className="text-2xl font-bold sm:text-3xl">Got a job? Let&apos;s find your contractor.</p>
            <p className="mt-2 text-sm text-slate-300">Tell us what you need done and where you are.</p>
          </div>
          <OpenFormButton className="shrink-0 px-7 py-3.5">
            Start a request <ArrowRight className="size-4" aria-hidden />
          </OpenFormButton>
        </div>

        <div className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.6fr_1fr_1fr]">
          <div id="contact">
            <Link to="/" aria-label={`${brand.name} home`} className="inline-block bg-white p-3"><Logo /></Link>
            <p className="mt-5 text-sm leading-relaxed text-slate-300">
              A referral service that helps connect people with independent local contractors, where suitable contractors are available. We do not perform the work ourselves.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-slate-200">
              {contact.phone && <li className="flex gap-2"><Phone className={icon} aria-hidden /><a className="hover:text-white" href={contact.phoneHref}>{contact.phone}</a></li>}
              {contact.email && <li className="flex gap-2"><Mail className={icon} aria-hidden /><a className="break-all hover:text-white" href={`mailto:${contact.email}`}>{contact.email}</a></li>}
              {contact.address && <li className="flex gap-2"><MapPin className={icon} aria-hidden />{contact.address}</li>}
              {legal.contactHref && <li className="flex gap-2"><MessageSquare className={icon} aria-hidden /><Link to={legal.contactHref} className="font-semibold hover:text-white">Send us a message</Link></li>}
            </ul>
          </div>

          <nav aria-label="Services">
            <h2 className={heading}>Services</h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4">
              {servicePages.map((s) => <li key={s.slug}><Link to={servicePath(s.slug)} className={link}>{s.name}</Link></li>)}
            </ul>
          </nav>

          <nav aria-label="Service areas">
            <h2 className={heading}>Service areas</h2>
            <ul className="mt-3">
              {locations.map((l) => <li key={l.slug}><Link to={l.path} className={link}>{l.name} contractors</Link></li>)}
            </ul>
          </nav>

          <nav aria-label="Company">
            <h2 className={heading}>Company</h2>
            <ul className="mt-3">
              {company.map((c) => <li key={c.href}><Link to={c.href} className={link}>{c.label}</Link></li>)}
            </ul>
          </nav>
        </div>
      </div>

      <div className="bg-black/30">
        <div className="mx-auto max-w-site px-4 py-6 text-xs leading-relaxed text-slate-400 sm:px-6">
          <p>
            <span className="font-semibold text-white">Contractor referral disclosure:</span> {brand.name} is a lead generation and referral service. Contractors are independent
            businesses, not employees or agents of this website. We do not guarantee contractor availability, licensing, insurance, pricing, response time or the quality of any
            work. Confirm credentials directly with any contractor you consider hiring.
          </p>
          <div className="mt-4 flex flex-wrap justify-between gap-x-5 gap-y-2 border-t border-white/10 pt-4">
            <span>© <CopyrightYear /> {brand.name}. All rights reserved.</span>
            <span className="flex gap-5">
              {legal.privacyHref && <Link to={legal.privacyHref} className="hover:text-white">Privacy Policy</Link>}
              {legal.termsHref && <Link to={legal.termsHref} className="hover:text-white">Terms of Use</Link>}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
