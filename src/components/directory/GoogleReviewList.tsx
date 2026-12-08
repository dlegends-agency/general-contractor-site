import { useEffect, useState } from "react";
import { ExternalLink, Star } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";

export interface GoogleReviewData {
  rating: { rating: number; count: number; url: string | null } | null;
  reviews: { author: string; authorUrl: string | null; authorPhoto: string | null; rating: number; text: string; when: string }[];
  writeUrl: string | null;
}

/** Asks our server for the live Google reviews. "unavailable" means Google could not be asked (not set up, or an error). */
export function useGoogleReviews(slug: string | undefined, wanted: boolean): { data: GoogleReviewData | null; loading: boolean; unavailable: boolean } {
  const [state, setState] = useState<{ slug: string; data: GoogleReviewData | null } | null>(null);
  useEffect(() => {
    if (!slug || !wanted) return;
    let cancelled = false;
    fetch(`/api/google/reviews?slug=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? (r.json() as Promise<GoogleReviewData>) : null))
      .catch(() => null)
      .then((data) => {
        if (!cancelled) setState({ slug, data: data && Array.isArray(data.reviews) ? data : null });
      });
    return () => {
      cancelled = true;
    };
  }, [slug, wanted]);
  const current = wanted && state && state.slug === slug ? state : null;
  return { data: current?.data ?? null, loading: wanted && !current, unavailable: Boolean(current && !current.data) };
}

export const Stars = ({ value }: { value: number }) => (
  <span className="inline-flex" role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`size-4 ${n <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} aria-hidden />)}
  </span>
);

/** The reviews as Google returns them, with each author named and linked, which Google requires. Never edited or filtered. */
export function GoogleReviewCards({ data }: { data: GoogleReviewData }) {
  if (data.reviews.length === 0) return <p className="text-sm text-slate-600">No written reviews on Google yet.</p>;
  return (
    <>
      <ul className="space-y-3">
        {data.reviews.map((r, i) => (
          <li key={`${r.author}-${i}`} className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-3">
              {r.authorPhoto
                ? <img src={r.authorPhoto} alt="" referrerPolicy="no-referrer" loading="lazy" className="size-9 rounded-full" />
                : <span className="grid size-9 place-items-center rounded-full bg-slate-100 text-sm font-bold text-navy" aria-hidden>{r.author.slice(0, 1)}</span>}
              <p className="min-w-0 text-sm">
                {r.authorUrl
                  ? <a href={r.authorUrl} target="_blank" rel="nofollow noopener noreferrer" className="font-semibold text-navy hover:underline">{r.author}</a>
                  : <span className="font-semibold text-navy">{r.author}</span>}
                <span className="mt-0.5 flex items-center gap-2 text-xs text-slate-500"><Stars value={r.rating} /> {r.when}</span>
              </p>
            </div>
            {r.text && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{r.text}</p>}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-slate-500">Reviews from Google. Google shares up to five of the most relevant ones.</p>
    </>
  );
}

export function GoogleSummary({ data }: { data: GoogleReviewData }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {data.rating && (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <span className="text-3xl font-bold text-navy">{data.rating.rating.toFixed(1)}</span>
          <Stars value={data.rating.rating} /> {data.rating.count} Google {data.rating.count === 1 ? "review" : "reviews"}
        </p>
      )}
      <div className="ml-auto flex flex-wrap gap-2">
        {data.writeUrl && <a href={data.writeUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}><Star className="size-4" aria-hidden /> Write a review</a>}
        {data.rating?.url && <a href={data.rating.url} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}><ExternalLink className="size-4" aria-hidden /> See all on Google</a>}
      </div>
    </div>
  );
}

/** The listing page section. Shows nothing for a listing that is free, not connected to Google, or when Google cannot be asked. */
export function ListingGoogleReviews({ slug, wanted }: { slug: string; wanted: boolean }) {
  const { data } = useGoogleReviews(slug, wanted);
  if (!data || (!data.rating && data.reviews.length === 0)) return null;
  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="mt-8 scroll-mt-24">
      <h2 id="reviews-heading" className="mb-3 text-lg font-semibold text-navy">Google reviews</h2>
      <div className="mb-4"><GoogleSummary data={data} /></div>
      <GoogleReviewCards data={data} />
    </section>
  );
}
