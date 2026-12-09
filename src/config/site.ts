export interface NavItem {
  label: string;
  href: string;
}

export interface SiteConfig {
  brand: { name: string; tagline: string; description: string };
  /** Production origin used for canonical URLs (override with VITE_SITE_URL). */
  url: string;
  contact: { phone?: string; phoneHref?: string; email?: string; address?: string };
  nav: NavItem[];
  seo: { title: string; description: string };
  /** Leave empty until the page exists; the footer renders plain text for empty hrefs. */
  legal: { privacyHref: string; termsHref: string; contactHref: string };
  /** Name used in the Privacy Policy and Terms (defaults to the brand name). Set VITE_LEGAL_ENTITY to the registered business name. */
  legalEntity: string;
  /** US state whose law governs the Terms. The governing-law clause is omitted when unset (VITE_LEGAL_GOVERNING_STATE). */
  governingState?: string;
}

const phone = import.meta.env.VITE_CONTACT_PHONE || undefined;

export const siteConfig: SiteConfig = {
  brand: {
    name: "Texas Contractor Hub",
    tagline: "Find · Connect · Hire local contractors",
    description:
      "A referral service that helps people with building, remodeling and repair jobs find independent local contractors, where suitable contractors are available.",
  },
  url: ((import.meta.env.VITE_SITE_URL as string | undefined) || (import.meta.env.DEV ? "http://localhost:3100" : "https://texascontractorhub.com")).replace(/\/+$/, ""),
  // Click-to-call is hidden unless a real number is configured.
  contact: {
    phone,
    phoneHref: phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : undefined,
    email: import.meta.env.VITE_CONTACT_EMAIL || undefined,
    address: import.meta.env.VITE_CONTACT_ADDRESS || undefined,
  },
  nav: [
    { label: "Home", href: "/" },
    { label: "How It Works", href: "/about#how-it-works" },
    { label: "Services", href: "/about#services" },
    { label: "Directory", href: "/directory" },
    { label: "About Us", href: "/about" },
    { label: "FAQ", href: "/about#faq" },
    { label: "Blog", href: "/blog" },
    { label: "For Contractors", href: "/pricing" },
  ],
  seo: {
    title: "Texas Contractor Hub | Find Local General Contractors",
    description:
      "Remodeling, roofing, plumbing, electrical, repairs or new construction: tell us about your job and we'll help you find suitable local contractors.",
  },
  legal: { privacyHref: "/privacy-policy", termsHref: "/terms-of-use", contactHref: "/contact" },
  legalEntity: (import.meta.env.VITE_LEGAL_ENTITY as string | undefined) || "Texas Contractor Hub",
  governingState: (import.meta.env.VITE_LEGAL_GOVERNING_STATE as string | undefined) || undefined,
};
