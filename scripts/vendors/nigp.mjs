// NAICS -> NIGP mapping for every lead trade. NAICS is the federal industry code on bids and SAM.gov registrations; NIGP is the commodity
// code Texas vendors list themselves under in the Comptroller's CMBL (class = 3 digits, item = 2 digits, written 910-36). The NIGP codes
// are from the Comptroller's commodity book (commbook.app.cpa.state.tx.us).
// The same rows are seeded in supabase/ (table naics_nigp_map); admins can edit that table and the sync reads it first.
import { LEAD_TRADES } from "../lead-trades.mjs";

// naics, NIGP class, NIGP item (null = the whole class), weight, lead trade, note
const ROWS = [
  ["238220", "910", "36", 100, "HVAC", "Heating, air conditioning and ventilation maintenance, repair and installation services"],
  ["238220", "914", "50", 100, "HVAC", "Heating, air conditioning and ventilation (new construction)"],
  ["238220", "910", "26", 80, "HVAC", "Furnace services"],
  ["238220", "936", "67", 70, "HVAC", "Refrigeration equipment maintenance and repair"],
  ["238220", "910", "04", 60, "HVAC", "Air duct cleaning services"],
  ["238220", "910", "17", 60, "HVAC", "HVAC / energy computerized control systems"],
  ["238220", "031", "03", 35, "HVAC", "Commercial and industrial air conditioner systems"],
  ["238220", "031", "06", 35, "HVAC", "Central air conditioning and heating systems"],
  ["238220", "031", "51", 30, "HVAC", "Central heating furnaces"],
  ["333415", "031", null, 40, "HVAC", "Air conditioning and warm air heating equipment"],
  ["811310", "936", "67", 50, "HVAC", "Commercial equipment repair: refrigeration"],
  ["238220", "910", "60", 100, "Plumbing", "Plumbing maintenance and repair"],
  ["238220", "914", "68", 100, "Plumbing", "Plumbing (new construction)"],
  ["238210", "910", "82", 100, "Electrical", "Wiring and other electrical maintenance and repair"],
  ["238210", "914", "38", 100, "Electrical", "Electrical (new construction)"],
  ["238160", "910", "66", 100, "Roofing", "Roofing, gutters and downspouts"],
  ["238160", "914", "73", 100, "Roofing", "Roofing and siding (new construction)"],
  ["238160", "910", "85", 50, "Roofing", "Skylight services"],
  ["238320", "910", "54", 100, "Painting & Flooring", "Painting, including caulking"],
  ["238320", "914", "61", 100, "Painting & Flooring", "Painting and wallpapering (new construction)"],
  ["238320", "910", "74", 60, "Painting & Flooring", "Wallpapering"],
  ["238330", "910", "25", 100, "Painting & Flooring", "Flooring"],
  ["238330", "914", "44", 100, "Painting & Flooring", "Flooring (new construction)"],
  ["238330", "910", "09", 60, "Painting & Flooring", "Carpet installation and repair"],
  ["238340", "910", "73", 80, "Painting & Flooring", "Tile and stone"],
  ["238340", "914", "83", 80, "Painting & Flooring", "Tile and marble (new construction)"],
  ["236118", "910", "65", 100, "General construction", "Remodeling and alteration"],
  ["236118", "910", "06", 60, "General construction", "Carpentry"],
  ["236118", "914", "27", 60, "General construction", "Carpentry (new construction)"],
  ["236118", "910", "75", 60, "General construction", "Wall and ceiling"],
  ["236118", "910", "45", 60, "General construction", "Lathing and plastering"],
  ["236118", "914", "64", 60, "General construction", "Plastering (new construction)"],
  ["236118", "910", "86", 60, "General construction", "Siding"],
  ["236118", "910", "24", 60, "General construction", "Fire and water damage restoration"],
  ["236118", "910", "42", 60, "General construction", "Kitchen and bathroom fixture repair"],
  ["236118", "910", "78", 50, "General construction", "Weatherization and waterproofing"],
  ["236220", "910", "65", 100, "General construction", "Remodeling and alteration"],
  ["236220", "914", "84", 40, "General construction", "Trade services, not otherwise classified"],
  ["236220", "912", null, 15, null, "General construction services (weak signal on its own)"],
  ["236220", "914", null, 15, null, "Trade construction services (weak signal on its own)"],
  ["238110", "914", "30", 100, "Foundation & Concrete", "Concrete (new construction)"],
  ["238110", "910", "51", 100, "Foundation & Concrete", "Masonry, concrete and stucco"],
  ["238110", "910", "08", 80, "Foundation & Concrete", "Concrete raising and undersealing"],
  ["238110", "910", "05", 80, "Foundation & Concrete", "Building and house leveling"],
  ["238140", "914", "55", 80, "Foundation & Concrete", "Masonry (new construction)"],
  ["238990", "988", "15", 100, "Fence & Walls", "Fence installation, maintenance and repair"],
  ["238150", "910", "30", 80, "Windows & Doors", "Glass replacement"],
  ["238150", "914", "47", 100, "Windows & Doors", "Glass and glazing (new construction)"],
  ["238150", "910", "79", 100, "Windows & Doors", "Windows, metal"],
  ["238350", "910", "80", 100, "Windows & Doors", "Windows, wood"],
  ["238350", "910", "14", 100, "Windows & Doors", "Door installation, metal"],
  ["238350", "910", "15", 100, "Windows & Doors", "Door installation, wood"],
  ["238290", "910", "55", 80, "Windows & Doors", "Overhead door services"],
  ["238990", "912", "63", 100, "Pool & Spa", "Swimming pool maintenance and repair"],
  ["238210", "939", "38", 100, "Solar", "Solar energy systems installation"],
  ["238910", "912", "40", 100, "Demolition", "Demolition services"],
  ["561730", "988", "52", 100, "Irrigation & Landscaping", "Landscaping"],
  ["561730", "934", "37", 100, "Irrigation & Landscaping", "Irrigation systems installation and repair"],
  ["561730", "912", "27", 80, "Irrigation & Landscaping", "Irrigation system construction"],
  ["561730", "988", "36", 50, "Irrigation & Landscaping", "Grounds maintenance and mowing"],
  ["561730", "988", "88", 50, "Irrigation & Landscaping", "Tree trimming"],
];

export const DEFAULT_MAP = ROWS.map(([naics, nigp_class, nigp_item, weight, , note]) => ({ naics, nigp_class, nigp_item, weight, note }));

const codeOf = (m) => (m.nigp_item ? `${m.nigp_class}-${m.nigp_item}` : m.nigp_class);
const TRADE_BY_CODE = new Map(ROWS.filter((r) => r[4]).map(([, nigp_class, nigp_item, , trade]) => [codeOf({ nigp_class, nigp_item }), trade]));
const NAICS_TRADES = new Map();
for (const [naics, , , , trade] of ROWS) if (trade) NAICS_TRADES.set(naics, new Set([...(NAICS_TRADES.get(naics) ?? []), trade]));

/** The lead trade a map row stands for, or null (a whole-class row, or a code an admin added). */
export const tradeOfRow = (m) => TRADE_BY_CODE.get(codeOf(m)) ?? null;
/** The NAICS codes that cover a trade. */
export const naicsFor = (trade) => [...NAICS_TRADES].filter(([, t]) => t.has(trade)).map(([n]) => n);
/** Every construction NAICS code asked of SAM.gov (equipment makers and repair shops are left out). */
export const SAM_NAICS = [...NAICS_TRADES.keys()].filter((n) => !["333415", "811310"].includes(n));

/** A vendor needs at least this score to be stored: it keeps equipment suppliers (031 only) and vague "construction" codes out. */
export const MIN_VENDOR_SCORE = 50;

// What a business NAME (or description) says it does. Deliberately narrow: "foundation" alone is usually a charity, "pool" a surname.
const NAME_PATTERNS = {
  "HVAC": /\b(hvac|air ?condition\w*|a\/c|heating|cooling|refrigerat\w*|mechanical|furnace|boiler|chiller|climate|comfort)\b/i,
  "Plumbing": /\b(plumb\w*|rooter)\b/i,
  "Electrical": /\b(electric|electrical|electricians?)\b/i,
  "Roofing": /\broof(s|ing|ers?)?\b/i,
  "Painting & Flooring": /\b(painting|painters?|flooring|floors|carpets?|tile)\b/i,
  "General construction": /\b(construction|remodel\w*|renovat\w*|builders?|restoration)\b/i,
  "Foundation & Concrete": /\b(concrete|masonry|foundation (repair|solutions))\b/i,
  "Fence & Walls": /\b(fence|fences|fencing)\b/i,
  "Windows & Doors": /\b(garage doors?|overhead doors?|glazing|windows? (and|&) doors?)\b/i,
  "Pool & Spa": /\b(swimming pools?|custom pools|pools? (and|&) spas?|pool (service|care|construction|builders?)s?)\b/i,
  "Solar": /\bsolar\b/i,
  "Demolition": /\bdemolition\b/i,
  "Irrigation & Landscaping": /\b(irrigation|landscap\w*|lawn|tree (service|care))\b/i,
};
const SUPPLIER = /\b(supply|supplies|wholesale|distribut\w*)\b/i;

/** The trades named in a piece of text. A supplier's name is not a contractor's. */
export function nameTrades(text) {
  const t = String(text ?? "");
  return SUPPLIER.test(t) ? [] : LEAD_TRADES.filter((trade) => NAME_PATTERNS[trade].test(t));
}

/** Map rows that apply to this NAICS code (exact match, or the map row is a 4-digit group the code falls under). */
export function targetsFor(naics, map = DEFAULT_MAP) {
  const n = String(naics ?? "").trim();
  if (!n) return [];
  return map.filter((m) => n === m.naics || (m.naics.length < 6 && n.startsWith(m.naics)));
}

/** How strongly a vendor's codes (and wording) say "does contracting work", 0-100. Saved as gov_vendors.hvac_score. Pure. */
export function tradeScore(vendor, map = DEFAULT_MAP) {
  const items = new Set(vendor.nigp_items ?? []);
  const classes = new Set(vendor.nigp_classes ?? []);
  const naics = new Set(vendor.naics ?? []);
  let best = 0;
  for (const m of map) {
    const hit = m.nigp_item ? items.has(`${m.nigp_class}-${m.nigp_item}`) : classes.has(m.nigp_class);
    if (hit) best = Math.max(best, m.weight);
    if (naics.has(m.naics)) best = Math.max(best, m.weight);
  }
  if (nameTrades(vendor.name).length) best = Math.max(best, 60);
  else if (best > 0 && nameTrades(vendor.description).length) best = Math.min(100, best + 10);
  return best;
}

/** The lead trades a vendor does: from its NIGP items and name; its NAICS codes (broader) and description only when those say nothing. */
export function tradesOf(vendor) {
  const out = new Set(nameTrades(vendor.name));
  for (const m of DEFAULT_MAP) {
    const trade = tradeOfRow(m);
    if (trade && m.weight >= MIN_VENDOR_SCORE && (vendor.nigp_items ?? []).includes(codeOf(m))) out.add(trade);
  }
  if (!out.size) for (const n of vendor.naics ?? []) for (const trade of NAICS_TRADES.get(n) ?? []) out.add(trade);
  if (!out.size) for (const trade of nameTrades(vendor.description)) out.add(trade);
  return LEAD_TRADES.filter((t) => out.has(t));
}

/** Listing service names (the ones in src/config/services.ts where there is one, else the trade itself). */
export function servicesFor(vendor) {
  const label = { "HVAC": "Heating & Cooling", "General construction": "Home Remodeling" };
  return tradesOf(vendor).map((t) => label[t] ?? t);
}
