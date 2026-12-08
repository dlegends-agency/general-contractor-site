// The trades a permit or government bid can be for. A contractor sees the trades that match the services on their listing (that matching is
// in supabase/update-2026-12-09-lead-trades.sql). Adding a trade here also means adding it to the check on public_permits.trade.
export const LEAD_TRADES = [
  "HVAC", "Plumbing", "Electrical", "Roofing", "Painting & Flooring", "General construction", "Foundation & Concrete",
  "Fence & Walls", "Windows & Doors", "Pool & Spa", "Solar", "Demolition", "Irrigation & Landscaping",
];

export const isLeadTrade = (trade) => LEAD_TRADES.includes(trade);
