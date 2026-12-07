export interface ServiceLocation {
  slug: string;
  name: string;
  state: string;
  type: "state" | "city";
  /** Landing page path, e.g. "/general-contractor-austin". */
  path: string;
  /** Short, factual local context used on the landing page. Keep it general and accurate. */
  context: string;
  /** Slugs of related locations for internal linking. */
  nearby: string[];
  /** Hero photo (public/images) with alt text and a CSS object-position focal point. */
  image: string;
  imageAlt: string;
  imageFocus: string;
  /** Flip to true only once contractor coverage is confirmed. */
  coverageConfirmed: boolean;
}

const path = (slug: string) => `/general-contractor-${slug}`;

// Example locations. Contractor coverage has not been confirmed for any of them.
export const locations: ServiceLocation[] = [
  {
    slug: "texas", name: "Texas", state: "Texas", type: "state", path: path("texas"), image: "/images/hero.jpg", imageAlt: "Construction crew framing a new building", imageFocus: "object-[50%_50%]", coverageConfirmed: false,
    context: "Texas building work has to cope with strong sun, heavy rain, hail in some regions and soils that can move with the seasons. Permit rules are set mostly by cities, so requirements differ from place to place.",
    nearby: ["austin", "dallas", "houston", "san-antonio"],
  },
  {
    slug: "austin", name: "Austin", state: "Texas", type: "city", path: path("austin"), image: "/images/svc-remodeling.jpg", imageAlt: "Worker renovating a home interior", imageFocus: "object-[50%_50%]", coverageConfirmed: false,
    context: "Austin projects range from updating older central neighborhoods to additions and new builds in growing suburbs. Tree protection and impervious cover rules can affect what you are allowed to build, so check early.",
    nearby: ["san-antonio", "dallas", "houston", "texas"],
  },
  {
    slug: "dallas", name: "Dallas", state: "Texas", type: "city", path: path("dallas"), image: "/images/svc-roofing.jpg", imageAlt: "Roofer working on a residential roof", imageFocus: "object-[50%_50%]", coverageConfirmed: false,
    context: "North Texas sees hail and strong storms, which makes roof and exterior repairs common. Clay soils that swell and shrink can also affect foundations, flatwork and drainage.",
    nearby: ["austin", "houston", "san-antonio", "texas"],
  },
  {
    slug: "houston", name: "Houston", state: "Texas", type: "city", path: path("houston"), image: "/images/svc-additions.jpg", imageAlt: "Wood framing of a house under construction", imageFocus: "object-[50%_50%]", coverageConfirmed: false,
    context: "Houston's heat, humidity and heavy rain put a premium on drainage, ventilation and moisture-resistant materials. Flood risk can affect permits and how you build, so check your property's flood zone.",
    nearby: ["austin", "san-antonio", "dallas", "texas"],
  },
  {
    slug: "san-antonio", name: "San Antonio", state: "Texas", type: "city", path: path("san-antonio"), image: "/images/dir-crew.jpg", imageAlt: "Contractors reviewing plans on a job site", imageFocus: "object-[50%_50%]", coverageConfirmed: false,
    context: "San Antonio has long hot summers and a mix of historic and newer neighborhoods. Work on properties in historic districts may need extra approval before it starts.",
    nearby: ["austin", "houston", "dallas", "texas"],
  },
];

/** Location pages are live. */
export const locationPagesPublished = true;

export const getLocation = (slug: string | undefined) => locations.find((l) => l.slug === slug);

/** "Austin, Texas" for cities; "Texas" for states. */
export const locationLabel = (l: ServiceLocation) => (l.type === "city" ? `${l.name}, ${l.state}` : l.name);
