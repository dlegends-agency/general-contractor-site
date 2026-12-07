import type { ReactNode } from "react";
import { Photo } from "@/components/Photo";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import type { Crumb } from "@/lib/schema";

/** Navy title banner shared by the inner pages, with an optional photo behind it. */
export function PageBanner({ title, text, crumbs, image, children }: { title: ReactNode; text?: ReactNode; crumbs?: Crumb[]; image?: string; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b-8 border-primary bg-navy">
      {image && <Photo src={image} alt="" width={1600} height={1066} fetchPriority="high" decoding="async" className="absolute inset-0 size-full object-cover opacity-30" />}
      <div className="relative mx-auto max-w-site px-4 py-12 text-center sm:px-6 sm:py-16">
        {crumbs && <div className="mb-5 flex justify-center"><Breadcrumbs crumbs={crumbs} light /></div>}
        <h1 className="mx-auto max-w-4xl text-3xl font-black text-white uppercase sm:text-5xl">{title}</h1>
        {text && <p className="mx-auto mt-4 max-w-2xl text-base text-slate-200 sm:text-lg">{text}</p>}
        {children && <div className="mt-7 flex flex-wrap justify-center gap-3">{children}</div>}
      </div>
    </section>
  );
}
