export const JOB_TYPES = [
  "Home Remodeling",
  "Kitchen or Bathroom",
  "Room Addition or New Build",
  "Roofing",
  "Plumbing",
  "Electrical",
  "Heating & Cooling",
  "Painting or Flooring",
  "Concrete, Decks or Fencing",
  "Handyman Repairs",
  "Commercial Project",
  "Other",
] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const URGENCY_OPTIONS = ["Immediately", "As soon as possible", "Flexible timing"] as const;

export type ServiceIcon =
  | "hammer"
  | "bath"
  | "house"
  | "roof"
  | "droplets"
  | "zap"
  | "fan"
  | "paint";

export interface ServiceCategory {
  id: string;
  name: string;
  description: string;
  icon: ServiceIcon;
  /** Job type preselected in the lead form when the card CTA is used. */
  issue: JobType;
  /** Slug of the guide page for this service (see serviceContent.ts). */
  pageSlug?: string;
  /** Photo shown on the service card (public/images). */
  image: string;
}

export const services: ServiceCategory[] = [
  { id: "remodeling", image: "/images/svc-remodeling.jpg", pageSlug: "home-remodeling", name: "Home Remodeling", icon: "hammer", issue: "Home Remodeling",
    description: "Whole-home updates, layout changes and interior renovations." },
  { id: "kitchen-bath", image: "/images/svc-kitchen.jpg", pageSlug: "kitchen-bathroom-remodeling", name: "Kitchen & Bathroom", icon: "bath", issue: "Kitchen or Bathroom",
    description: "Cabinets, counters, tile, showers, tubs and fixtures." },
  { id: "additions", image: "/images/svc-additions.jpg", pageSlug: "room-additions-new-construction", name: "Additions & New Builds", icon: "house", issue: "Room Addition or New Build",
    description: "Extra rooms, garages, outbuildings and new construction." },
  { id: "roofing", image: "/images/svc-roofing.jpg", pageSlug: "roofing", name: "Roofing", icon: "roof", issue: "Roofing",
    description: "Leaks, storm damage, repairs and full roof replacement." },
  { id: "plumbing", image: "/images/svc-plumbing.jpg", pageSlug: "plumbing", name: "Plumbing", icon: "droplets", issue: "Plumbing",
    description: "Leaks, clogs, water heaters, fixtures and new lines." },
  { id: "electrical", image: "/images/svc-electrical.jpg", pageSlug: "electrical", name: "Electrical", icon: "zap", issue: "Electrical",
    description: "Wiring, panels, outlets, lighting and safety fixes." },
  { id: "hvac", image: "/images/svc-hvac.jpg", pageSlug: "heating-cooling", name: "Heating & Cooling", icon: "fan", issue: "Heating & Cooling",
    description: "AC, furnace and heat pump repair or replacement." },
  { id: "painting-flooring", image: "/images/svc-painting.jpg", pageSlug: "painting-flooring", name: "Painting & Flooring", icon: "paint", issue: "Painting or Flooring",
    description: "Interior and exterior paint, drywall, tile, wood and vinyl." },
];
