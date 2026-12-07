import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Logo } from "@/components/Logo";
import { Photo } from "@/components/Photo";

/** Split-screen frame for the sign-in pages: photo and points on the left, the form on the right. */
export function AuthShell({ heading, points, image, children }: { heading: string; points: string[]; image: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-navy lg:block">
        <Photo src={image} alt="" width={1600} height={1066} decoding="async" className="absolute inset-0 size-full object-cover opacity-35" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <p className="max-w-md text-4xl font-black uppercase">{heading}</p>
          <ul className="mt-6 space-y-3 border-t-4 border-primary pt-6">
            {points.map((p) => <li key={p} className="flex items-start gap-3"><Check className="mt-1 size-5 shrink-0 text-accent" strokeWidth={3} aria-hidden /> {p}</li>)}
          </ul>
        </div>
      </aside>
      <main className="flex flex-col items-center justify-center px-4 py-10">
        <Link to="/" aria-label={`${siteConfig.brand.name} home`} className="mb-8"><Logo className="sm:!h-20" /></Link>
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
