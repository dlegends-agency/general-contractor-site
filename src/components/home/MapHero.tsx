import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import { MapPin, Search } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { ConnectDialog } from "@/components/home/ConnectDialog";
import { services, type JobType } from "@/config/services";
import { LEAD_FORM_ID, onOpenLeadDialog, preselectIssue } from "@/lib/lead-events";
import type { Listing } from "@/lib/types";

const ListingMap = lazy(() => import("@/components/home/ListingMap"));

const noSubscribe = () => () => {};
/** False while the page is pre-rendered on the server and during hydration, true in the browser afterwards. */
const useIsClient = () => useSyncExternalStore(noSubscribe, () => true, () => false);

export interface MapFilters {
  q: string;
  city: string;
  service: string;
}

interface Props {
  listings: Listing[];
  filters: MapFilters;
  cities: string[];
  onChange: (next: MapFilters) => void;
}

const field = "w-full bg-transparent px-4 py-3.5 text-base text-slate-700 outline-none placeholder:text-slate-500";

/** Opener: a "Let us connect you" band, then a map with a pin for each shown contractor and a search bar over it. */
export function MapHero({ listings, filters, cities, onChange }: Props) {
  const isClient = useIsClient();
  const { hash } = useLocation();
  // A link to /#lead-form opens the pop-up on arrival.
  const [open, setOpen] = useState(() => hash === `#${LEAD_FORM_ID}`);
  const issue = useRef<JobType | undefined>(undefined);
  // Any "request a contractor" button on the site opens the pop-up here.
  useEffect(() => onOpenLeadDialog((i) => { issue.current = i; setOpen(true); }), []);
  // The form mounts with the pop-up, so hand it the chosen issue once it is there.
  useEffect(() => {
    if (open && issue.current) preselectIssue(issue.current);
    issue.current = undefined;
  }, [open]);
  const set = (key: keyof MapFilters, value: string) => onChange({ ...filters, [key]: value });
  return (
    <section aria-labelledby="map-hero-title">
      <div className="bg-navy px-4 py-10 text-center sm:px-6 sm:py-14">
        <h1 id="map-hero-title" className="text-3xl font-bold text-white sm:text-5xl">Let us connect you with a local contractor</h1>
        <p className="mx-auto mt-3 max-w-2xl text-blue-100 sm:text-lg">Tell us about your project and we&apos;ll help you find independent Texas contractors, or browse the map below.</p>
        <button type="button" onClick={() => setOpen(true)} className={buttonClass("primary", "mt-6 px-8 text-lg")}>Let us connect you</button>
      </div>

      <div className="relative h-[34rem] bg-slate-200 sm:h-[38rem]">
        {/* The map needs the browser, so the server page and the first client render show the same placeholder. */}
        {isClient ? (
          <Suspense fallback={<p className="p-6 text-slate-600">Loading map…</p>}>
            <ListingMap listings={listings} />
          </Suspense>
        ) : (
          <p className="p-6 text-slate-600">Loading map…</p>
        )}
        <form role="search" onSubmit={(e) => e.preventDefault()}
          className="absolute inset-x-3 bottom-6 z-[500] mx-auto grid max-w-4xl overflow-hidden rounded-2xl bg-white shadow-xl ring-8 ring-white/40 sm:grid-cols-[1.2fr_1fr_1fr_auto] sm:rounded-full">
          <label className="relative flex items-center">
            <span className="sr-only">What are you looking for?</span>
            <Search className="ml-4 size-4 shrink-0 text-slate-400" aria-hidden />
            <input value={filters.q} onChange={(e) => set("q", e.target.value)} placeholder="What are you looking for?" className={field} />
          </label>
          <label className="flex items-center border-t border-slate-200 sm:border-t-0 sm:border-l">
            <span className="sr-only">City</span>
            <MapPin className="ml-4 size-4 shrink-0 text-slate-400" aria-hidden />
            <select value={filters.city} onChange={(e) => set("city", e.target.value)} className={field}>
              <option value="">All cities</option>
              {cities.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="flex items-center border-t border-slate-200 sm:border-t-0 sm:border-l">
            <span className="sr-only">Category</span>
            <select value={filters.service} onChange={(e) => set("service", e.target.value)} className={field}>
              <option value="">All categories</option>
              {services.map((s) => <option key={s.id}>{s.name}</option>)}
            </select>
          </label>
          <a href="#contractors" className="bg-primary px-8 py-3.5 text-center font-semibold text-white hover:bg-primary-dark">Search</a>
        </form>
      </div>
      <ConnectDialog open={open} onClose={() => setOpen(false)} />
    </section>
  );
}
