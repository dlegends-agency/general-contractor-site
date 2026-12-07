import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Photo } from "@/components/Photo";
import { services } from "@/config/services";
import { servicePath } from "@/config/serviceContent";
import { reveal } from "@/lib/reveal";

/** Tile sizes, in the order of the services list: one large, one wide, the rest single. */
const spans = ["sm:col-span-2 sm:row-span-2", "", "", "sm:col-span-2", "", "", "", ""];

export function TradeMosaic() {
  return (
    <section id="services" aria-labelledby="services-title" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-site px-4 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b-4 border-navy pb-4">
          <h2 id="services-title" className="text-3xl font-black text-navy uppercase sm:text-4xl">Trades we cover</h2>
          <Link to="/services" className="font-bold text-primary hover:underline">All service guides →</Link>
        </div>
        <ul className="grid auto-rows-[13rem] grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((s, i) => (
            <li key={s.id} {...reveal(i)} className={spans[i] ?? ""}>
              <Link to={servicePath(s.pageSlug ?? "home-remodeling")} className="group relative block size-full overflow-hidden bg-navy">
                <Photo src={s.image} alt="" width={800} height={500} loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy via-navy/45 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 p-4">
                  <span className="flex items-center justify-between gap-2 text-lg font-black text-white uppercase">
                    {s.name}
                    <ArrowUpRight className="size-5 shrink-0 bg-primary p-0.5 transition-transform group-hover:-translate-y-1" aria-hidden />
                  </span>
                  <span className="mt-1 block text-sm text-slate-200">{s.description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
