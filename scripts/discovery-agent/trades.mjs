// What a contractor can do, as the discovery agent reads it: the listing service name (src/config/services.ts, plus the lead trades that
// have no service card), the words that show it, and the OpenStreetMap tags for it. `general` marks work that does not narrow a search.
export const SERVICES = [
  { name: "Home Remodeling", re: /remodel|renovat|general contract/i, osm: ["craft=carpenter", "office=construction_company"], general: true },
  { name: "Kitchen & Bathroom", re: /(kitchen|bath(room)?)s? (remodel|renovat|install)|cabinets?\b|countertops?\b/i, osm: [] },
  { name: "Additions & New Builds", re: /(room|home) additions?|new (home )?construction|custom homes?|new builds?\b|home builders?/i, osm: ["craft=builder"], general: true },
  { name: "Roofing", re: /\broof(ing|ers?|s)?\b|shingles?\b/i, osm: ["craft=roofer"] },
  { name: "Plumbing", re: /plumb|water heater|drain clean|sewer/i, osm: ["craft=plumber"] },
  { name: "Electrical", re: /\belectric(al|ians?)?\b|rewir|panel upgrade/i, osm: ["craft=electrician"] },
  { name: "Heating & Cooling", re: /\bhvac\b|air[- ]condition|\ba\/c\b|\bac (repair|service|installation|unit)|heating|furnace|heat pump/i, osm: ["craft=hvac", "shop=hvac"] },
  { name: "Painting & Flooring", re: /\bpaint(ing|ers?)\b|flooring|floor install|hardwood floor/i, osm: ["craft=painter", "craft=floorer", "craft=tiler"] },
  { name: "Foundation & Concrete", re: /foundation repair|concrete|masonry/i, osm: ["craft=stonemason"] },
  { name: "Fence & Walls", re: /\bfenc(e|es|ing)\b|retaining walls?/i, osm: [] },
  { name: "Windows & Doors", re: /(window|door) (replacement|installation|repair)|replacement windows|garage doors?|glazing/i, osm: ["craft=glaziery", "craft=window_construction"] },
  { name: "Pool & Spa", re: /pool (construction|builders?|service|repair|cleaning)|swimming pools?/i, osm: [] },
  { name: "Solar", re: /\bsolar\b/i, osm: [] },
  { name: "Demolition", re: /\bdemolition\b/i, osm: [] },
  { name: "Irrigation & Landscaping", re: /landscap|irrigation|sprinkler|lawn care/i, osm: ["craft=gardener"] },
];

/**
 * The OpenStreetMap tags to look for. A search naming a trade ("roofing contractor") gets that trade's tags; "general contractor", or a
 * trade OpenStreetMap has no tag for, gets them all and the website check sorts the results.
 */
export function osmTagsFor(query = "") {
  const named = SERVICES.filter((s) => !s.general && s.re.test(query)).flatMap((s) => s.osm);
  return named.length ? named : SERVICES.flatMap((s) => s.osm);
}
