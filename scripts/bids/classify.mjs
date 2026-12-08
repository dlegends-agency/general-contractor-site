// Turns one SAM.gov contract opportunity (a row of the public daily file) into a bid we keep, or drops it.
// SAM.gov is the federal government's site for contracts it wants to buy. A "bid" here is a notice a local contractor could answer.

/** Federal industry (NAICS) codes of the construction trades. 238220 covers both plumbing and HVAC, so it is split by the words. */
const NAICS_TRADES = {
  238110: ["Foundation & Concrete", "poured concrete contractors"],
  238140: ["Foundation & Concrete", "masonry contractors"],
  238150: ["Windows & Doors", "glass and glazing contractors"],
  238160: ["Roofing", "roofing contractors"],
  238210: ["Electrical", "electrical contractors"],
  238310: ["Painting & Flooring", "drywall and insulation contractors"],
  238320: ["Painting & Flooring", "painting contractors"],
  238330: ["Painting & Flooring", "flooring contractors"],
  238340: ["Painting & Flooring", "tile and terrazzo contractors"],
  238910: ["Demolition", "site preparation contractors"],
  561730: ["Irrigation & Landscaping", "landscaping services"],
};
/** Product and service codes that name a trade: maintenance and repair, installation, and equipment. */
const PSC_TRADES = { J041: "HVAC", J042: "HVAC", N041: "HVAC", N042: "HVAC", 4120: "HVAC", 4130: "HVAC", 4140: "HVAC", 4520: "HVAC", 4510: "Plumbing" };
/** Construction (Y) and upkeep (Z) of buildings. Roads, dams and utility lines have other letters and are left out. */
const BUILDING_PSC = /^[YZ][12][A-HJ]/;

/** Words that mean the work of a trade. Kept to phrases about work, so that a purchase of parts or supplies does not match. */
const TRADE_WORDS = [
  ["HVAC", /\bhvac\b|air[- ]condition|\ba\/c\b|chiller|boiler|furnace|heat pump|cooling tower|air handl|ventilation|refrigerat|heating (and|&) cooling|heating,? ventilat|mini[- ]?split|thermostat|mechanical (system|room|upgrade)/i],
  ["Plumbing", /plumbing|water heater|sewer (line|repair|replac)|water line|gas line|repip|backflow|restroom (renovat|repair|upgrade)/i],
  ["Electrical", /electrical (upgrade|repair|system|service|work|panel|distribution|install)|rewir|switchgear|panel (upgrade|replac)|generator (install|repair|replac|maint)|lighting (upgrade|replac|retrofit|install|repair)/i],
  ["Roofing", /\bre-?roof|\broofs?\b.{0,30}(replac|repair|install)|(replac|repair|install)\w*.{0,30}\broofs?\b|\broofing\b/i],
  ["Painting & Flooring", /\b(re)?painting\b|\bpaint (the|interior|exterior|building)|floor(ing)? (replac|repair|install|refinish)|(replac|repair|install|refinish)\w*.{0,20}\bfloor(s|ing)?\b|carpet (replac|install)|drywall/i],
  ["Foundation & Concrete", /foundation repair|\bconcrete (work|repair|replac|slab|pav|pad|sidewalk)|sidewalk (repair|replac)|masonry/i],
  ["Fence & Walls", /\bfenc(e|ing)\b|retaining wall|perimeter gate/i],
  ["Windows & Doors", /(replac|repair|install)\w*.{0,30}\b(windows|doors?)\b|\b(window|door)s? (replac|repair|install)/i],
  ["Pool & Spa", /swimming pool|pool (repair|replaster|renovat|maint|resurfac)/i],
  ["Solar", /solar (panel|array|power|energy)|photovoltaic/i],
  ["Demolition", /demolition|\bdemolish/i],
  ["Irrigation & Landscaping", /landscap|irrigation|grounds maintenance|lawn (care|maint|mow)|mowing|tree (removal|trimming)/i],
  ["General construction", /renovat|remodel|design[- ]build|general construction|building (repair|addition|upgrade)|tenant improvement|interior alteration/i],
];

/** Notice types that are still asking for something. Awards, justifications and surplus sales are not leads. */
const OPEN_TYPES = /solicitation|presolicitation|sources sought|special notice|request for information|combined synopsis/i;
const NOT_LEADS = /award|justification|sale of surplus|intent to bundle/i;

const SET_ASIDE_SHORT = {
  SBA: "small business", SBP: "small business", "8A": "8(a)", "8AN": "8(a)", HZC: "HUBZone", HZS: "HUBZone",
  SDVOSBC: "service-disabled veteran-owned", SDVOSBS: "service-disabled veteran-owned", WOSB: "women-owned", WOSBSS: "women-owned",
  EDWOSB: "women-owned", EDWOSBSS: "women-owned", VSA: "veteran-owned", VSS: "veteran-owned",
};

/** The columns of the daily file, by name. */
export function columnIndex(header) {
  const at = (name) => header.indexOf(name);
  const cols = {};
  for (const n of ["NoticeId", "Title", "Sol#", "Department/Ind.Agency", "Sub-Tier", "Office", "PostedDate", "Type", "SetASideCode", "SetASide", "ResponseDeadLine", "NaicsCode", "ClassificationCode", "PopStreetAddress", "PopCity", "PopState", "PopZip", "Active", "PrimaryContactFullname", "PrimaryContactEmail", "PrimaryContactPhone", "PrimaryContactTitle", "SecondaryContactFullname", "SecondaryContactEmail", "SecondaryContactPhone", "State", "City", "ZipCode", "AdditionalInfoLink", "Link", "Description"]) cols[n] = at(n);
  return cols;
}

const clean = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/\s+/g, " ").trim();
const orNull = (s) => clean(s) || null;
const titleCase = (s) => clean(s).toLowerCase().replace(/(^|[\s/(-])([a-z])/g, (m, a, b) => a + b.toUpperCase());

/** The trades a notice is for (the clearest first) and why, or null when it is not work for any trade on the site. */
export function classifyBid({ naics, psc, title, description }) {
  const code = String(naics ?? "").trim();
  const product = String(psc ?? "").trim().toUpperCase();
  const head = String(description ?? "").slice(0, 1500);
  const construction = /^23[68]/.test(code) || code === "561730" || BUILDING_PSC.test(product);
  const wordsIn = (text) => TRADE_WORDS.filter(([, re]) => re.test(text)).map(([trade]) => trade);

  const trades = new Set();
  let reason = null;
  const add = (found, why) => {
    if (!found.length) return;
    reason ??= why;
    for (const t of found) trades.add(t);
  };

  if (NAICS_TRADES[code]) add([NAICS_TRADES[code][0]], `NAICS ${code} (${NAICS_TRADES[code][1]})`);
  if (code === "238220") {
    const named = wordsIn(`${title} ${head}`).filter((t) => t === "HVAC" || t === "Plumbing");
    add(named.length ? named : ["HVAC", "Plumbing"], "NAICS 238220 (plumbing, heating and air-conditioning contractors)");
  }
  if (PSC_TRADES[product]) add([PSC_TRADES[product]], `Product and service code ${product}`);
  const inTitle = wordsIn(title);
  add(inTitle, `${inTitle[0]} work in the title`);
  // A description is only searched for other trades when the notice is a building job; elsewhere a passing mention means little.
  const inText = wordsIn(head).filter((t) => construction || t === "HVAC");
  add(inText, `${inText[0]} work in the description`);
  // Whole-building contractors, and building jobs that name no particular trade.
  if (/^236/.test(code)) add(["General construction"], `NAICS ${code} (building construction)`);
  if (!trades.size && construction) add(["General construction"], /^23[68]/.test(code) ? `NAICS ${code} (construction)` : `Product and service code ${product} (building work)`);

  return trades.size ? { trades: [...trades], reason } : null;
}

/** An ISO date (or null) from the file's several date styles. */
export function isoOrNull(text) {
  let iso = String(text ?? "").trim().replace(" ", "T");
  // A date with no time zone is read as UTC, so the answer is the same on every computer.
  if (iso && !/(Z|[+-]\d{2}:?\d{2})$/.test(iso)) iso += "Z";
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** One line: the kind of notice, what it is, where, when it is due and who is buying. */
export function summarizeBid({ noticeType, setAsideCode, title, city, state, responseDue, agency }) {
  const aside = SET_ASIDE_SHORT[String(setAsideCode).toUpperCase()];
  const kind = `${clean(noticeType) || "Notice"}${aside ? ` (${aside} set-aside)` : ""}`;
  const what = clean(title).replace(/\.$/, "");
  const where = [city && titleCase(city), state].filter(Boolean).join(", ");
  const due = responseDue ? `, due ${new Date(responseDue).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}` : "";
  return `${kind}: ${what}${where ? ` in ${where}` : ""}${due}${agency ? ` (${titleCase(agency)})` : ""}.`.replace(/\s+/g, " ");
}

/**
 * Reads one row of the daily file. Returns a bid, or null when it is not an open Texas notice for one of the site's trades.
 * `now` is the time to compare the deadline with; a notice whose deadline has passed is dropped.
 */
/** A usable email address (one @, a dot in the domain, no spaces). */
export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s ?? "").trim());

/** A contracting officer we can contact: a name, a phone number and an email address. */
export const isCompleteContact = (c) => Boolean(c && c.name && String(c.phone ?? "").replace(/\D/g, "").length >= 10 && isEmail(c.email));

/** Keeps only notices with at least one contact that has a name, phone and email, and only those contacts on them. */
export function keepComplete(bids) {
  return bids.map((b) => ({ ...b, contacts: (b.contacts ?? []).filter(isCompleteContact) })).filter((b) => b.contacts.length > 0);
}

export function mapBid(row, c, { state = "TX", now = Date.now(), maxAgeDays = 365 } = {}) {
  if (row[c.Active] !== "Yes") return null;
  const placeState = row[c.PopState] || row[c.State];
  if (placeState !== state) return null;
  const noticeType = row[c.Type];
  if (NOT_LEADS.test(noticeType) || !OPEN_TYPES.test(noticeType)) return null;

  const responseDue = isoOrNull(row[c.ResponseDeadLine]);
  if (responseDue && Date.parse(responseDue) < now) return null;
  const postedAt = isoOrNull(row[c.PostedDate]);
  if (postedAt && now - Date.parse(postedAt) > maxAgeDays * 86_400_000) return null;

  const title = clean(row[c.Title]);
  const naics = clean(row[c.NaicsCode]);
  const psc = clean(row[c.ClassificationCode]);
  const description = clean(row[c.Description]);
  const match = classifyBid({ naics, psc, title, description });
  if (!match) return null;

  const agency = clean(row[c["Sub-Tier"]]) || clean(row[c["Department/Ind.Agency"]]);
  const city = clean(row[c.PopCity]) || clean(row[c.City]);
  const setAsideCode = clean(row[c.SetASideCode]);
  const hasSetAside = setAsideCode !== "" && setAsideCode.toUpperCase() !== "NONE";
  const contact = (n, e, p, t) => ({ name: orNull(row[n]), email: orNull(row[e])?.toLowerCase() ?? null, phone: orNull(row[p]), title: t === undefined ? null : orNull(row[t]) });

  return {
    notice_id: clean(row[c.NoticeId]),
    title: title.slice(0, 300),
    solicitation_number: orNull(row[c["Sol#"]]),
    agency: agency || null,
    department: orNull(row[c["Department/Ind.Agency"]]),
    office: orNull(row[c.Office]),
    notice_type: clean(noticeType),
    posted_at: postedAt,
    response_due: responseDue,
    set_aside: hasSetAside ? orNull(row[c.SetASide]) : null,
    set_aside_code: hasSetAside ? setAsideCode : null,
    naics: naics || null,
    psc: psc || null,
    trades: match.trades,
    relevance: match.reason,
    city: city ? titleCase(city) : null,
    state: placeState,
    zip: orNull(row[c.PopZip]) ?? orNull(row[c.ZipCode]),
    address: orNull(row[c.PopStreetAddress]),
    contacts: [
      contact(c.PrimaryContactFullname, c.PrimaryContactEmail, c.PrimaryContactPhone, c.PrimaryContactTitle),
      contact(c.SecondaryContactFullname, c.SecondaryContactEmail, c.SecondaryContactPhone),
    ].filter((p) => p.name || p.email || p.phone),
    description: description.slice(0, 4000) || null,
    sam_url: orNull(row[c.Link]),
    info_url: orNull(row[c.AdditionalInfoLink]),
    summary: summarizeBid({ noticeType, setAsideCode: hasSetAside ? setAsideCode : "", title, city, state: placeState, responseDue, agency }),
  };
}
