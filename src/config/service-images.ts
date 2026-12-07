/** Photo for each service guide, keyed by slug. Guides without their own photo use the fallback. */
const images: Record<string, string> = {
  "home-remodeling": "/images/svc-remodeling.jpg",
  "kitchen-bathroom-remodeling": "/images/svc-kitchen.jpg",
  "room-additions-new-construction": "/images/svc-additions.jpg",
  roofing: "/images/svc-roofing.jpg",
  plumbing: "/images/svc-plumbing.jpg",
  electrical: "/images/svc-electrical.jpg",
  "heating-cooling": "/images/svc-hvac.jpg",
  "painting-flooring": "/images/svc-painting.jpg",
  "concrete-decks-fencing": "/images/form-pro.jpg",
  "handyman-repairs": "/images/form-pro.jpg",
  "commercial-construction": "/images/hero.jpg",
};

export const serviceImage = (slug: string) => images[slug] ?? "/images/hero.jpg";
