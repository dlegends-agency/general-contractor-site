import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { MapHero, type MapFilters } from "@/components/home/MapHero";
import { ListingCard } from "@/components/directory/ListingCard";
import { buttonClass } from "@/components/ui/Button";
import { siteConfig } from "@/config/site";
import { usePublishedListings } from "@/lib/directory";
import { isFeatured } from "@/lib/plans";
import { webPageLd } from "@/lib/schema";
import { usePageMeta } from "@/lib/use-page-meta";

/** Cards drawn at once: thousands together would freeze a phone. */
const PER_PAGE = 24;

/** Homepage version 2: a map of every contractor first, then the whole directory. */
export default function MapHomePage() {
  usePageMeta({
    title: siteConfig.seo.title,
    description: siteConfig.seo.description,
    path: "/home-map",
    jsonLd: [webPageLd(siteConfig.seo.title, siteConfig.seo.description, "/home-map")],
  });
  const { data: listings, loading, error } = usePublishedListings();
  const [filters, setFilters] = useState<MapFilters>({ q: "", city: "", service: "" });
  // How far "Show more" has gone. It starts again when a filter changes.
  const [more, setMore] = useState({ key: "", count: PER_PAGE });
  const key = JSON.stringify(filters);
  const count = more.key === key ? more.count : PER_PAGE;

  const cities = useMemo(() => [...new Set(listings.map((l) => l.city))].sort(), [listings]);
  const shown = useMemo(() => {
    const term = filters.q.trim().toLowerCase();
    return listings.filter(
      (l) =>
        (!filters.city || l.city === filters.city) &&
        (!filters.service || l.services.includes(filters.service)) &&
        (!term || [l.business_name, l.city, l.state, l.description, l.service_areas, l.services.join(" ")].join(" ").toLowerCase().includes(term)),
    );
  }, [listings, filters]);

  return (
    <>
      <Header />
      <main>
        <MapHero listings={shown} filters={filters} cities={cities} onChange={setFilters} />
        <section id="contractors" aria-labelledby="all-title" className="scroll-mt-20 bg-surface py-10">
          <div className="mx-auto max-w-site px-4 sm:px-6">
            <h2 id="all-title" className="text-2xl font-bold text-navy sm:text-3xl">Local contractors</h2>
            <p role="status" aria-live="polite" className="mt-1 text-sm text-slate-600">
              {!loading && !error && `${shown.length} ${shown.length === 1 ? "business" : "businesses"} found`}
              {!loading && !error && shown.some(isFeatured) && <span className="ml-2 text-slate-500">Businesses marked Featured pay for placement.</span>}
            </p>
            <div className="mt-4">
              {error ? (
                <p className="rounded-2xl border border-orange-200 bg-orange-50 p-6 text-sm text-orange-900">The directory couldn&apos;t be loaded right now. Please try again later.</p>
              ) : loading ? (
                <p className="text-slate-600">Loading…</p>
              ) : shown.length === 0 ? (
                <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center font-semibold text-navy">No businesses match your search.</p>
              ) : (
                <>
                  <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {shown.slice(0, count).map((l) => <ListingCard key={l.id} listing={l} placement="directory" />)}
                  </ul>
                  {shown.length > count && (
                    <p className="mt-6 text-center">
                      <button type="button" onClick={() => setMore({ key, count: count + PER_PAGE })} className={buttonClass("secondary")}>Show more ({shown.length - count} left)</button>
                    </p>
                  )}
                </>
              )}
            </div>
            <p className="mt-8 text-center text-sm text-slate-600">
              Are you a contractor? <Link to="/directory/add" className="font-semibold text-primary">List your business</Link>
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
