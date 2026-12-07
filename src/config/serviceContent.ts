import type { JobType } from "@/config/services";
import type { FaqItem } from "@/config/faq";

export interface ContentSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface ServicePageContent {
  slug: string;
  /** Short name used in links and breadcrumbs. */
  name: string;
  /** Job type preselected in the request form from this page. */
  issue: JobType;
  /** <title>, kept near 60 characters. */
  title: string;
  /** Meta description, kept near 155 characters. */
  metaDescription: string;
  h1: string;
  intro: string;
  sections: ContentSection[];
  faqs: FaqItem[];
  related: string[];
  /** Keyword-plan IDs this page targets. Empty until keyword research is done for general contracting. */
  keywordIds: string[];
}

export const servicePages: ServicePageContent[] = [
  {
    slug: "home-remodeling", name: "Home Remodeling", issue: "Home Remodeling", keywordIds: [],
    title: "Home Remodeling: Planning and Hiring Guide",
    metaDescription: "Planning a home remodel in Texas? How to set the scope, what a general contractor does, permits to check and questions to ask before you hire.",
    h1: "Home Remodeling: What to Plan Before You Hire",
    intro: "A remodel goes better when the scope, budget and responsibilities are clear before work starts. This guide covers the basics.",
    sections: [
      { id: "scope", heading: "Start with the scope", paragraphs: ["Write down what must change, what would be nice and what stays. A clear list helps contractors price the same job and reduces surprises later."] },
      { id: "general-contractor", heading: "What a general contractor does", paragraphs: ["A general contractor manages the whole job: scheduling, materials, subcontractors such as plumbers and electricians, and inspections. Texas has no statewide general contractor license, so check references, insurance and any city registration yourself."] },
      { id: "permits", heading: "Permits and approvals", paragraphs: ["Structural, electrical and plumbing changes often need a city permit, and some neighborhoods have HOA or historic rules. Confirm requirements with your city before work begins."] },
      { id: "cost", heading: "What affects the cost", paragraphs: ["Prices vary widely by location, materials and the condition of the property, so be wary of any single number. Get more than one written, itemized estimate and compare like with like."] },
      { id: "hiring", heading: "Questions to ask before you hire", paragraphs: ["We're a referral service, not a contractor. We can help you look for independent local contractors, but we can't promise availability, pricing or response times."], bullets: ["Can you share proof of insurance and references for similar jobs?", "Is a license required for this work, and what is your license number?", "What exactly is included in the written estimate?", "Who pulls the permits?", "What is the payment schedule and the warranty on labor and materials?"] },
    ],
    faqs: [
      { question: "Can I live at home during a remodel?", answer: "Often yes, but it depends on which rooms, utilities and dust are involved. Ask your contractor how they will protect living areas." },
      { question: "Should I hold money in reserve?", answer: "Yes. Opening walls can reveal problems, so many homeowners keep a contingency for unexpected work." },
    ],
    related: ["kitchen-bathroom-remodeling", "room-additions-new-construction", "painting-flooring"],
  },
  {
    slug: "kitchen-bathroom-remodeling", name: "Kitchen & Bathroom Remodeling", issue: "Kitchen or Bathroom", keywordIds: [],
    title: "Kitchen and Bathroom Remodeling Guide",
    metaDescription: "What to decide before a kitchen or bathroom remodel: layout, plumbing and electrical changes, waterproofing, lead times and hiring questions.",
    h1: "Kitchen and Bathroom Remodeling",
    intro: "Kitchens and bathrooms combine plumbing, electrical and finish work, so planning matters more than in most rooms.",
    sections: [
      { id: "layout", heading: "Layout drives the work", paragraphs: ["Keeping sinks, toilets and appliances where they are usually keeps the job simpler. Moving them can mean new plumbing, wiring and venting."] },
      { id: "waterproofing", heading: "Waterproofing and ventilation", paragraphs: ["Showers and wet walls need a proper waterproofing system behind the tile, and bathrooms need working ventilation. Ask what system will be used."] },
      { id: "lead-times", heading: "Order long-lead items early", paragraphs: ["Cabinets, counters, windows and specialty fixtures can take weeks. Confirm delivery dates before demolition starts."] },
      { id: "cost", heading: "What affects the cost", paragraphs: ["Prices vary widely by location, materials and the condition of the property, so be wary of any single number. Get more than one written, itemized estimate and compare like with like."] },
      { id: "hiring", heading: "Questions to ask before you hire", paragraphs: ["We're a referral service, not a contractor. We can help you look for independent local contractors, but we can't promise availability, pricing or response times."], bullets: ["Can you share proof of insurance and references for similar jobs?", "Is a license required for this work, and what is your license number?", "What exactly is included in the written estimate?", "Who pulls the permits?", "What is the payment schedule and the warranty on labor and materials?"] },
    ],
    faqs: [
      { question: "How long does a bathroom remodel take?", answer: "It depends on size, layout changes and material delivery. Ask for a written schedule." },
      { question: "Can I reuse my cabinets?", answer: "Sometimes. Painting or refacing can work if the cabinet boxes are sound." },
    ],
    related: ["home-remodeling", "plumbing", "painting-flooring"],
  },
  {
    slug: "room-additions-new-construction", name: "Room Additions & New Construction", issue: "Room Addition or New Build", keywordIds: [],
    title: "Room Additions and New Construction Guide",
    metaDescription: "Adding a room or building new? Learn about design, permits, setbacks, utility locating and what to ask a builder before signing.",
    h1: "Room Additions and New Construction",
    intro: "Adding space or building from the ground up involves design, approvals and several trades in the right order.",
    sections: [
      { id: "design", heading: "Design and feasibility", paragraphs: ["Check lot setbacks, easements, drainage and utility capacity before you pay for detailed plans. An architect, designer or design-build contractor can help."] },
      { id: "permits", heading: "Permits and inspections", paragraphs: ["New space normally needs permits and inspections. Inside city limits the city sets the process; outside them, county rules differ."] },
      { id: "digging", heading: "Call before you dig", paragraphs: ["Before any digging, call 811 so underground utility lines can be marked."] },
      { id: "cost", heading: "What affects the cost", paragraphs: ["Prices vary widely by location, materials and the condition of the property, so be wary of any single number. Get more than one written, itemized estimate and compare like with like."] },
      { id: "hiring", heading: "Questions to ask before you hire", paragraphs: ["We're a referral service, not a contractor. We can help you look for independent local contractors, but we can't promise availability, pricing or response times."], bullets: ["Can you share proof of insurance and references for similar jobs?", "Is a license required for this work, and what is your license number?", "What exactly is included in the written estimate?", "Who pulls the permits?", "What is the payment schedule and the warranty on labor and materials?"] },
    ],
    faqs: [
      { question: "Do I need engineered foundation plans?", answer: "Many additions and new homes do, especially on expansive soils. Ask your builder and check city requirements." },
      { question: "Is a garage conversion an addition?", answer: "It creates new living space and often needs a permit, even without new walls." },
    ],
    related: ["home-remodeling", "concrete-decks-fencing", "electrical"],
  },
  {
    slug: "roofing", name: "Roofing", issue: "Roofing", keywordIds: [],
    title: "Roof Repair and Replacement in Texas",
    metaDescription: "Roof leak or storm damage? Warning signs, safe first steps, insurance tips and what to ask a Texas roofing contractor before you hire.",
    h1: "Roof Repair and Replacement",
    intro: "Sun, wind and hail are hard on Texas roofs. Here is how to approach a repair or replacement.",
    sections: [
      { id: "signs", heading: "Signs your roof needs attention", paragraphs: ["Look from the ground rather than climbing up."], bullets: ["Water stains on ceilings or in the attic", "Missing, lifted or cracked shingles", "Granules collecting in gutters", "Damaged flashing around chimneys and vents"] },
      { id: "storm", heading: "After a storm", paragraphs: ["Photograph damage, protect the inside from water and contact your insurer about their process. Be cautious of anyone who pressures you to sign on the spot."] },
      { id: "licensing", heading: "Check your roofer", paragraphs: ["Texas does not license roofers statewide, so verify insurance, references and a local address. A contractor may not legally waive your insurance deductible."] },
      { id: "cost", heading: "What affects the cost", paragraphs: ["Prices vary widely by location, materials and the condition of the property, so be wary of any single number. Get more than one written, itemized estimate and compare like with like."] },
      { id: "hiring", heading: "Questions to ask before you hire", paragraphs: ["We're a referral service, not a contractor. We can help you look for independent local contractors, but we can't promise availability, pricing or response times."], bullets: ["Can you share proof of insurance and references for similar jobs?", "Is a license required for this work, and what is your license number?", "What exactly is included in the written estimate?", "Who pulls the permits?", "What is the payment schedule and the warranty on labor and materials?"] },
    ],
    faqs: [
      { question: "Repair or replace?", answer: "It depends on the roof's age, how widespread the damage is and the condition of the decking. Ask for written options." },
      { question: "Do I need a permit?", answer: "Some cities require one for re-roofing. Check with your city." },
    ],
    related: ["home-remodeling", "painting-flooring", "handyman-repairs"],
  },
  {
    slug: "plumbing", name: "Plumbing", issue: "Plumbing", keywordIds: [],
    title: "Plumbing Repair and Installation Guide",
    metaDescription: "Leaks, clogs, water heaters and new lines: what to do first, Texas plumber licensing and questions to ask before work starts.",
    h1: "Plumbing Repairs and Installations",
    intro: "Water damage spreads quickly, so knowing your first steps helps while you look for a plumber.",
    sections: [
      { id: "first", heading: "First steps for a leak", paragraphs: ["Shut off the water at the fixture or the main valve, keep water away from electricity and document damage. If you smell gas, leave and call your gas utility."] },
      { id: "common", heading: "Common jobs", paragraphs: ["Plumbers handle more than leaks."], bullets: ["Clogged drains and sewer lines", "Water heater repair or replacement", "Fixture and appliance connections", "Repiping and slab leaks"] },
      { id: "licensing", heading: "Plumber licensing", paragraphs: ["Plumbers in Texas are licensed by the Texas State Board of Plumbing Examiners. Ask for the license number and check it."] },
      { id: "cost", heading: "What affects the cost", paragraphs: ["Prices vary widely by location, materials and the condition of the property, so be wary of any single number. Get more than one written, itemized estimate and compare like with like."] },
      { id: "hiring", heading: "Questions to ask before you hire", paragraphs: ["We're a referral service, not a contractor. We can help you look for independent local contractors, but we can't promise availability, pricing or response times."], bullets: ["Can you share proof of insurance and references for similar jobs?", "Is a license required for this work, and what is your license number?", "What exactly is included in the written estimate?", "Who pulls the permits?", "What is the payment schedule and the warranty on labor and materials?"] },
    ],
    faqs: [
      { question: "What is a slab leak?", answer: "A leak in a water or drain line under a concrete foundation. Signs include warm floor spots, unexplained water bills or the sound of running water." },
      { question: "Should I use chemical drain cleaner?", answer: "Use caution. It can damage some pipes and is hazardous to whoever opens the line next." },
    ],
    related: ["kitchen-bathroom-remodeling", "handyman-repairs", "commercial-construction"],
  },
  {
    slug: "electrical", name: "Electrical", issue: "Electrical", keywordIds: [],
    title: "Electrical Repair and Upgrade Guide",
    metaDescription: "Tripping breakers, panel upgrades, new circuits or EV chargers: warning signs, Texas electrician licensing and what to ask.",
    h1: "Electrical Repairs and Upgrades",
    intro: "Electrical work carries fire and shock risk, so it is one area where a licensed professional matters most.",
    sections: [
      { id: "warning", heading: "Warning signs", paragraphs: ["Turn off the circuit if it is safe to do so and get help. Call emergency services for smoke or fire."], bullets: ["Breakers that trip repeatedly", "Burning smells or warm outlets", "Flickering lights across several rooms", "Buzzing from the panel"] },
      { id: "upgrades", heading: "Common upgrades", paragraphs: ["Panel upgrades, added circuits, lighting, ceiling fans, generators and EV chargers may need permits and inspections."] },
      { id: "licensing", heading: "Electrician licensing", paragraphs: ["Electricians and electrical contractors in Texas are licensed by the Texas Department of Licensing and Regulation (TDLR). You can look up a license on its website."] },
      { id: "cost", heading: "What affects the cost", paragraphs: ["Prices vary widely by location, materials and the condition of the property, so be wary of any single number. Get more than one written, itemized estimate and compare like with like."] },
      { id: "hiring", heading: "Questions to ask before you hire", paragraphs: ["We're a referral service, not a contractor. We can help you look for independent local contractors, but we can't promise availability, pricing or response times."], bullets: ["Can you share proof of insurance and references for similar jobs?", "Is a license required for this work, and what is your license number?", "What exactly is included in the written estimate?", "Who pulls the permits?", "What is the payment schedule and the warranty on labor and materials?"] },
    ],
    faqs: [
      { question: "Can I reset a tripped breaker?", answer: "Once is reasonable. If it trips again, leave it off and have the circuit checked." },
      { question: "Do I need a panel upgrade for an EV charger?", answer: "It depends on your panel's capacity and existing load. An electrician can calculate it." },
    ],
    related: ["home-remodeling", "heating-cooling", "commercial-construction"],
  },
  {
    slug: "heating-cooling", name: "Heating & Cooling", issue: "Heating & Cooling", keywordIds: [],
    title: "Heating and AC Repair and Replacement",
    metaDescription: "AC not cooling or furnace not heating? Safe checks, repair versus replacement, Texas HVAC licensing and what to ask a contractor.",
    h1: "Heating and Cooling Repair and Replacement",
    intro: "Texas summers make air conditioning urgent. Start with safe checks, then bring in a professional.",
    sections: [
      { id: "checks", heading: "Safe checks first", paragraphs: ["Check these before you call."], bullets: ["Thermostat mode, setting and batteries", "Air filter", "Breaker and unit service switch", "Blocked vents or outdoor unit"] },
      { id: "replace", heading: "Repair or replace", paragraphs: ["Weigh the equipment's age, repair history, warranty and written estimates for both options."] },
      { id: "licensing", heading: "HVAC licensing", paragraphs: ["Air conditioning and refrigeration contractors in Texas are licensed by TDLR. Ask for the license number."] },
      { id: "cost", heading: "What affects the cost", paragraphs: ["Prices vary widely by location, materials and the condition of the property, so be wary of any single number. Get more than one written, itemized estimate and compare like with like."] },
      { id: "hiring", heading: "Questions to ask before you hire", paragraphs: ["We're a referral service, not a contractor. We can help you look for independent local contractors, but we can't promise availability, pricing or response times."], bullets: ["Can you share proof of insurance and references for similar jobs?", "Is a license required for this work, and what is your license number?", "What exactly is included in the written estimate?", "Who pulls the permits?", "What is the payment schedule and the warranty on labor and materials?"] },
    ],
    faqs: [
      { question: "Why is my AC running but not cooling?", answer: "Common causes are a dirty filter, a frozen coil, low refrigerant or a failed fan or compressor." },
      { question: "Can I add refrigerant myself?", answer: "No. It requires certification, and low refrigerant usually means a leak that needs repair." },
    ],
    related: ["electrical", "home-remodeling", "commercial-construction"],
  },
  {
    slug: "painting-flooring", name: "Painting & Flooring", issue: "Painting or Flooring", keywordIds: [],
    title: "Painting, Drywall and Flooring Guide",
    metaDescription: "Plan painting, drywall or flooring work: surface prep, moisture checks, material choices, lead paint in older homes and hiring questions.",
    h1: "Painting, Drywall and Flooring",
    intro: "Finishes are what you see every day, and preparation decides how long they last.",
    sections: [
      { id: "prep", heading: "Preparation matters", paragraphs: ["Good paint work includes cleaning, repairs, sanding and priming. Good flooring starts with a flat, dry subfloor."] },
      { id: "materials", heading: "Choosing materials", paragraphs: ["Think about moisture, pets and traffic. Tile and vinyl handle water better than solid wood."] },
      { id: "older-homes", heading: "Older homes", paragraphs: ["Homes built before 1978 may contain lead paint. Paid work that disturbs it generally requires an EPA lead-safe certified firm."] },
      { id: "cost", heading: "What affects the cost", paragraphs: ["Prices vary widely by location, materials and the condition of the property, so be wary of any single number. Get more than one written, itemized estimate and compare like with like."] },
      { id: "hiring", heading: "Questions to ask before you hire", paragraphs: ["We're a referral service, not a contractor. We can help you look for independent local contractors, but we can't promise availability, pricing or response times."], bullets: ["Can you share proof of insurance and references for similar jobs?", "Is a license required for this work, and what is your license number?", "What exactly is included in the written estimate?", "Who pulls the permits?", "What is the payment schedule and the warranty on labor and materials?"] },
    ],
    faqs: [
      { question: "How soon can I walk on new floors?", answer: "It depends on the material and adhesive or finish. Follow the installer's instructions." },
      { question: "Is one coat of paint enough?", answer: "Often not. Ask the estimate to state primer and number of coats." },
    ],
    related: ["home-remodeling", "kitchen-bathroom-remodeling", "handyman-repairs"],
  },
  {
    slug: "concrete-decks-fencing", name: "Concrete, Decks & Fencing", issue: "Concrete, Decks or Fencing", keywordIds: [],
    title: "Concrete, Deck and Fence Project Guide",
    metaDescription: "Driveways, patios, decks and fences: drainage, soil, property lines, HOA rules, calling 811 and what to ask a contractor.",
    h1: "Concrete, Decks and Fencing",
    intro: "Outdoor projects depend on good site preparation and knowing where your lines are, above and below ground.",
    sections: [
      { id: "before", heading: "Before you build", paragraphs: ["Confirm property lines, HOA rules and city permits, and call 811 before digging."] },
      { id: "concrete", heading: "Concrete and drainage", paragraphs: ["Base preparation, reinforcement, control joints and slope all matter, especially on expansive clay."] },
      { id: "wood", heading: "Decks and fences", paragraphs: ["Ask about post depth, hardware rated for treated lumber and railing height rules."] },
      { id: "cost", heading: "What affects the cost", paragraphs: ["Prices vary widely by location, materials and the condition of the property, so be wary of any single number. Get more than one written, itemized estimate and compare like with like."] },
      { id: "hiring", heading: "Questions to ask before you hire", paragraphs: ["We're a referral service, not a contractor. We can help you look for independent local contractors, but we can't promise availability, pricing or response times."], bullets: ["Can you share proof of insurance and references for similar jobs?", "Is a license required for this work, and what is your license number?", "What exactly is included in the written estimate?", "Who pulls the permits?", "What is the payment schedule and the warranty on labor and materials?"] },
    ],
    faqs: [
      { question: "Will new concrete crack?", answer: "Some cracking is common. Control joints help manage where it happens." },
      { question: "Who owns a shared fence?", answer: "It depends on where it sits and any agreement. Check your survey and talk with your neighbor." },
    ],
    related: ["room-additions-new-construction", "handyman-repairs", "home-remodeling"],
  },
  {
    slug: "handyman-repairs", name: "Handyman Repairs", issue: "Handyman Repairs", keywordIds: [],
    title: "Handyman Services: Small Repairs Guide",
    metaDescription: "Small repairs and punch lists: what a handyman can do, which jobs need a licensed trade and how to describe your list.",
    h1: "Handyman and Small Repair Jobs",
    intro: "Many jobs are too small for a full project crew. Bundling them into one visit often makes sense.",
    sections: [
      { id: "typical", heading: "Typical jobs", paragraphs: ["Examples include:"], bullets: ["Doors, trim and hardware", "Drywall patches and caulking", "Mounting and assembly", "Minor exterior repairs"] },
      { id: "limits", heading: "Know the limits", paragraphs: ["Plumbing, electrical and HVAC work generally requires a licensed professional."] },
      { id: "list", heading: "Write a clear list", paragraphs: ["Photos and measurements help a contractor estimate time and bring the right materials."] },
      { id: "cost", heading: "What affects the cost", paragraphs: ["Prices vary widely by location, materials and the condition of the property, so be wary of any single number. Get more than one written, itemized estimate and compare like with like."] },
      { id: "hiring", heading: "Questions to ask before you hire", paragraphs: ["We're a referral service, not a contractor. We can help you look for independent local contractors, but we can't promise availability, pricing or response times."], bullets: ["Can you share proof of insurance and references for similar jobs?", "Is a license required for this work, and what is your license number?", "What exactly is included in the written estimate?", "Who pulls the permits?", "What is the payment schedule and the warranty on labor and materials?"] },
    ],
    faqs: [
      { question: "Is there a minimum charge?", answer: "Many businesses have one. Ask before booking." },
      { question: "Can one visit cover several repairs?", answer: "Usually, if you share the full list in advance." },
    ],
    related: ["painting-flooring", "plumbing", "concrete-decks-fencing"],
  },
  {
    slug: "commercial-construction", name: "Commercial Construction", issue: "Commercial Project", keywordIds: [],
    title: "Commercial Construction and Repair Guide",
    metaDescription: "Tenant finish-outs, repairs and maintenance for offices, shops and restaurants: planning, codes, accessibility and contractor questions.",
    h1: "Commercial Construction and Maintenance",
    intro: "Work at a business affects staff and customers, so scheduling and code compliance matter as much as price.",
    sections: [
      { id: "types", heading: "Common commercial work", paragraphs: ["Examples include:"], bullets: ["Tenant improvements and finish-outs", "Roofing and exterior repairs", "Plumbing, electrical and HVAC service", "Ongoing maintenance"] },
      { id: "codes", heading: "Codes and accessibility", paragraphs: ["Commercial work can involve fire, health and accessibility requirements. Larger projects in Texas may need registration with TDLR for architectural barriers review."] },
      { id: "schedule", heading: "Plan around business hours", paragraphs: ["Agree on access, noise, cleanup and after-hours work in writing."] },
      { id: "cost", heading: "What affects the cost", paragraphs: ["Prices vary widely by location, materials and the condition of the property, so be wary of any single number. Get more than one written, itemized estimate and compare like with like."] },
      { id: "hiring", heading: "Questions to ask before you hire", paragraphs: ["We're a referral service, not a contractor. We can help you look for independent local contractors, but we can't promise availability, pricing or response times."], bullets: ["Can you share proof of insurance and references for similar jobs?", "Is a license required for this work, and what is your license number?", "What exactly is included in the written estimate?", "Who pulls the permits?", "What is the payment schedule and the warranty on labor and materials?"] },
    ],
    faqs: [
      { question: "Do you handle commercial jobs?", answer: "You can submit a commercial request and we'll help look for contractors who take commercial work, subject to availability." },
      { question: "Should I ask for a certificate of insurance?", answer: "Yes, and check whether your landlord requires to be named on it." },
    ],
    related: ["electrical", "plumbing", "heating-cooling"],
  },
];

export const getServicePage = (slug: string | undefined) => servicePages.find((s) => s.slug === slug);
export const servicePath = (slug: string) => `/services/${slug}`;
