import { siteConfig } from "@/config/site";

/**
 * Brand logo supplied by the site owner (public/logo.png, transparent). It carries its own navy outline,
 * so the same file works on light and dark backgrounds.
 */
export function Logo({ className = "" }: { light?: boolean; className?: string }) {
  return (
    <img
      src="/logo.png"
      alt={siteConfig.brand.name}
      width={900}
      height={260}
      decoding="async"
      className={`h-11 w-auto sm:h-14 xl:h-[4.25rem] ${className}`}
    />
  );
}
