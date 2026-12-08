// Matches vendors to a government bid or building permit. Pure, so it is tested offline.
import { DEFAULT_MAP, nameTrades, naicsFor, targetsFor, tradeOfRow } from "./nigp.mjs";

export const MATCH_THRESHOLD = 60;

/** SAM.gov set-aside codes -> the vendor classification that qualifies. */
const SET_ASIDE_CLASS = [
  [/^(SBA|SBP)$/i, "Small business"], [/^8A/i, "8(a)"], [/^(HZC|HZS)$/i, "HUBZone"], [/^SDVOSB/i, "Service-disabled veteran"],
  [/^(WOSB|EDWOSB)/i, "Woman-owned"], [/^(VSA|VSS)$/i, "Veteran-owned"],
];

const city = (s) => String(s ?? "").trim().toLowerCase();

/**
 * opp = { kind: "bid" | "permit", trades?, naics?, state, city?, zip?, setAsideCode? }. `trades` are lead trades: a permit has one, a bid can
 * have several. Returns { score, reasons } or null when the vendor does not fit (wrong state, or its codes are for other work).
 */
export function scoreVendor(vendor, opp, map = DEFAULT_MAP) {
  if (!opp.state || !vendor.state || city(opp.state) !== city(vendor.state)) return null; // a vendor must be in the work's state
  const trades = opp.trades ?? [];
  const ofTrade = (m) => trades.includes(tradeOfRow(m));
  // The bid's NAICS rows, narrowed to its trades (238220 is both plumbing and HVAC). With no NAICS rows, every code for the trades.
  let targets = targetsFor(opp.naics, map);
  if (trades.length) {
    const narrowed = targets.filter(ofTrade);
    if (narrowed.length) targets = narrowed;
    else if (!targets.length) targets = map.filter(ofTrade);
  }
  const items = new Set(vendor.nigp_items ?? []);
  const classes = new Set(vendor.nigp_classes ?? []);
  let code = 0;
  let codeWhy = null;
  for (const m of targets) {
    const hitItem = m.nigp_item && items.has(`${m.nigp_class}-${m.nigp_item}`);
    const hitClass = !m.nigp_item && classes.has(m.nigp_class);
    if ((hitItem || hitClass) && m.weight > code) {
      code = m.weight;
      codeWhy = `NIGP ${m.nigp_class}${m.nigp_item ? `-${m.nigp_item}` : ""}${m.note ? ` (${m.note})` : ""}`;
    }
  }
  const wantedNaics = opp.naics ? [String(opp.naics)] : trades.flatMap(naicsFor);
  const registered = (vendor.naics ?? []).find((n) => wantedNaics.includes(n));
  if (registered && code < 100) {
    code = 100;
    codeWhy = `NAICS ${registered} registered`;
  }
  const named = nameTrades(vendor.name).find((t) => trades.includes(t));
  if (named && code < 60) {
    code = 60;
    codeWhy = `${named} in the business name`;
  }
  if (code === 0) return null;
  const reasons = [codeWhy];

  let loc = 5;
  if (opp.city && vendor.city && city(opp.city) === city(vendor.city)) {
    loc = 20;
    reasons.push(`Based in ${vendor.city}`);
  } else if (opp.zip && vendor.postal_code && String(opp.zip).slice(0, 3) === String(vendor.postal_code).slice(0, 3)) {
    loc = 12;
    reasons.push("Nearby ZIP area");
  } else reasons.push(`In ${vendor.state}`);

  let qual = 0;
  const wanted = SET_ASIDE_CLASS.find(([re]) => re.test(String(opp.setAsideCode ?? "")))?.[1];
  if (wanted && (vendor.classifications ?? []).includes(wanted)) {
    qual = 10;
    reasons.push(`Qualifies for the ${wanted} set-aside`);
  } else if (wanted) {
    qual = -15; // a set-aside the vendor does not qualify for
    reasons.push(`Set-aside needs ${wanted}`);
  }

  const score = Math.max(0, Math.min(100, Math.round(code * 0.7 + loc + qual)));
  return { score, reasons };
}

/** The best vendors for one opportunity (score at or above the threshold), best first. */
export function matchVendors(vendors, opp, { map = DEFAULT_MAP, threshold = MATCH_THRESHOLD, limit = 25 } = {}) {
  const out = [];
  for (const v of vendors) {
    const m = scoreVendor(v, opp, map);
    if (m && m.score >= threshold) out.push({ vendor: v, ...m });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
