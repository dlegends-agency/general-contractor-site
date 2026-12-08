// Google Places API (New) helpers. Only the place ID is stored; ratings are fetched live when a listing page is viewed,
// because Google's terms do not allow storing or caching ratings.
import type { Env } from "./stripe";

export interface Candidate {
  id: string;
  name: string;
  address: string;
}

export interface Rating {
  rating: number;
  count: number;
  url: string | null;
}

export const isPlaceId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{10,200}$/.test(v);

/** Candidate businesses from a Text Search response. Entries without an id or name are dropped. */
export function parseCandidates(data: unknown): Candidate[] {
  const places = (data as { places?: { id?: unknown; displayName?: { text?: unknown }; formattedAddress?: unknown }[] } | null)?.places ?? [];
  return places
    .filter((p) => isPlaceId(p.id) && typeof p.displayName?.text === "string")
    .map((p) => ({ id: p.id as string, name: p.displayName?.text as string, address: typeof p.formattedAddress === "string" ? p.formattedAddress : "" }))
    .slice(0, 5);
}

/** A usable rating from a Place Details response, or null (no rating, out of range, not a number). */
export function parseRating(data: unknown): Rating | null {
  const d = data as { rating?: unknown; userRatingCount?: unknown; googleMapsUri?: unknown } | null;
  if (typeof d?.rating !== "number" || !(d.rating >= 1 && d.rating <= 5)) return null;
  const count = typeof d.userRatingCount === "number" && d.userRatingCount >= 0 ? Math.floor(d.userRatingCount) : 0;
  const url = typeof d.googleMapsUri === "string" && /^https:\/\/([a-z0-9-]+\.)*google\.com\//i.test(d.googleMapsUri) ? d.googleMapsUri : null;
  return { rating: Math.round(d.rating * 10) / 10, count, url };
}

/** Same rule as the site: a paid plan counts only until plan_until. */
export function isPaidNow(listing: { plan?: string | null; plan_until?: string | null }, now = Date.now()): boolean {
  if (!listing.plan || listing.plan === "free") return false;
  return !listing.plan_until || new Date(listing.plan_until).getTime() > now;
}

const BASE = "https://places.googleapis.com/v1";

export async function searchPlaces(env: Env, query: string): Promise<Candidate[]> {
  const res = await fetch(`${BASE}/places:searchText`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": env.GOOGLE_PLACES_API_KEY ?? "", "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress" },
    // Many contractors work at the customer's address and show no street address on Google. Search leaves those out unless asked.
    body: JSON.stringify({ textQuery: query, maxResultCount: 5, regionCode: "US", includePureServiceAreaBusinesses: true }),
  });
  if (!res.ok) throw new Error(`Places search ${res.status}`);
  return parseCandidates(await res.json());
}

export interface BusinessDetails {
  business_name: string;
  city: string;
  state: string;
  phone?: string | null;
}

const plain = (s: string) => s.toLowerCase().replace(/\b(llc|inc|co|corp|ltd)\b/g, "").replace(/[^a-z0-9]/g, "");

/**
 * Looks for a listing's own business, by phone number and by name and town: Google may hold it under a slightly different name, and a
 * name search alone fills up with other contractors. Results carrying the listing's name come first; at most 5.
 */
export async function findBusiness(env: Env, b: BusinessDetails): Promise<Candidate[]> {
  const digits = (b.phone ?? "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  const queries = [`${b.business_name} ${b.city} ${b.state}`];
  // Google asks for the country code and a space when searching by phone number.
  if (digits.length === 10) queries.unshift(`+1 ${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`);
  const found = new Map<string, Candidate>();
  for (const q of queries) for (const c of await searchPlaces(env, q)) if (!found.has(c.id)) found.set(c.id, c);
  const wanted = plain(b.business_name);
  const named = (c: Candidate) => (wanted && (plain(c.name).includes(wanted) || (plain(c.name).length > 5 && wanted.includes(plain(c.name)))) ? 0 : 1);
  return [...found.values()].sort((x, y) => named(x) - named(y)).slice(0, 5);
}

export interface LiveHours {
  /** One line per day as Google writes it, for example "Monday: 8:00 AM – 5:00 PM". */
  lines: string[];
  openNow: boolean | null;
}

/** Opening hours from a Place Details response, or null when Google has none. */
export function parseHours(data: unknown): LiveHours | null {
  const h = (data as { regularOpeningHours?: { weekdayDescriptions?: unknown; openNow?: unknown } } | null)?.regularOpeningHours;
  if (!Array.isArray(h?.weekdayDescriptions)) return null;
  const lines = h.weekdayDescriptions.filter((l): l is string => typeof l === "string" && l.length > 0 && l.length <= 100).slice(0, 7);
  if (lines.length === 0) return null;
  return { lines, openNow: typeof h.openNow === "boolean" ? h.openNow : null };
}

export interface LivePhoto {
  /** Google's name for the photo: "places/<place id>/photos/<reference>". */
  name: string;
  /** Who took it, as Google asks us to show. */
  attribution: string | null;
}

const PHOTO_NAME = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;
export const isPhotoName = (v: unknown): v is string => typeof v === "string" && v.length <= 400 && PHOTO_NAME.test(v);

/** The first photo of the place (Google lists the business's own photos first), or null. */
export function parsePhoto(data: unknown): LivePhoto | null {
  const first = (data as { photos?: { name?: unknown; authorAttributions?: { displayName?: unknown }[] }[] } | null)?.photos?.[0];
  if (!first || !isPhotoName(first.name)) return null;
  const who = first.authorAttributions?.[0]?.displayName;
  return { name: first.name, attribution: typeof who === "string" && who.length > 0 && who.length <= 100 ? who : null };
}

/** The short-lived image address for one photo (about 400 pixels wide). Nothing is stored. */
export async function photoUri(env: Env, name: string): Promise<string | null> {
  if (!isPhotoName(name)) return null;
  const res = await fetch(`${BASE}/${name}/media?maxWidthPx=400&skipHttpRedirect=true`, { headers: { "X-Goog-Api-Key": env.GOOGLE_PLACES_API_KEY ?? "" } });
  if (!res.ok) throw new Error(`Places photo ${res.status}`);
  const uri = ((await res.json()) as { photoUri?: unknown } | null)?.photoUri;
  return typeof uri === "string" && /^https:\/\/([a-z0-9-]+\.)*(googleusercontent\.com|ggpht\.com|google\.com)\//i.test(uri) ? uri : null;
}

/** Rating, opening hours and the first photo's name in one Place Details request (one billed call). Nothing is stored. */
export async function placeLive(env: Env, placeId: string): Promise<{ rating: Rating | null; hours: LiveHours | null; photo: LivePhoto | null }> {
  const res = await fetch(`${BASE}/places/${encodeURIComponent(placeId)}`, {
    headers: { "X-Goog-Api-Key": env.GOOGLE_PLACES_API_KEY ?? "", "X-Goog-FieldMask": "rating,userRatingCount,googleMapsUri,regularOpeningHours,photos" },
  });
  if (!res.ok) throw new Error(`Places details ${res.status}`);
  const data = await res.json();
  return { rating: parseRating(data), hours: parseHours(data), photo: parsePhoto(data) };
}

export interface LiveReview {
  author: string;
  authorUrl: string | null;
  authorPhoto: string | null;
  rating: number;
  text: string;
  /** As Google words it, for example "3 weeks ago". */
  when: string;
}

const googleLink = (v: unknown) => (typeof v === "string" && /^https:\/\/([a-z0-9-]+\.)*(google\.com|googleusercontent\.com|ggpht\.com)\//i.test(v) ? v : null);

/** The reviews in a Place Details response (Google returns at most five). Entries without an author or a rating are dropped. */
export function parseReviews(data: unknown): LiveReview[] {
  const list = (data as { reviews?: unknown } | null)?.reviews;
  if (!Array.isArray(list)) return [];
  return (list as { rating?: unknown; text?: { text?: unknown }; relativePublishTimeDescription?: unknown; authorAttribution?: { displayName?: unknown; uri?: unknown; photoUri?: unknown } }[])
    .filter((r) => typeof r?.rating === "number" && r.rating >= 1 && r.rating <= 5 && typeof r.authorAttribution?.displayName === "string")
    .slice(0, 5)
    .map((r) => ({
      author: (r.authorAttribution?.displayName as string).slice(0, 100),
      authorUrl: googleLink(r.authorAttribution?.uri),
      authorPhoto: googleLink(r.authorAttribution?.photoUri),
      rating: Math.round(r.rating as number),
      text: typeof r.text?.text === "string" ? r.text.text.slice(0, 4000) : "",
      when: typeof r.relativePublishTimeDescription === "string" ? r.relativePublishTimeDescription.slice(0, 60) : "",
    }));
}

/** Where a customer writes a Google review for a place. */
export const writeReviewUrl = (placeId: string) => `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`;

/** Rating and reviews, asked live. Kept apart from placeLive because Google bills requests with reviews at a higher rate. */
export async function placeReviews(env: Env, placeId: string): Promise<{ rating: Rating | null; reviews: LiveReview[] }> {
  const res = await fetch(`${BASE}/places/${encodeURIComponent(placeId)}`, {
    headers: { "X-Goog-Api-Key": env.GOOGLE_PLACES_API_KEY ?? "", "X-Goog-FieldMask": "rating,userRatingCount,googleMapsUri,reviews" },
  });
  if (!res.ok) throw new Error(`Places reviews ${res.status}`);
  const data = await res.json();
  return { rating: parseRating(data), reviews: parseReviews(data) };
}
