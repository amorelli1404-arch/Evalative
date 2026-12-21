/**
 * lib/kitchenRenovation/pricing.ts
 *
 * The kitchen-renovation unit-price table: US national figures in USD.
 *
 * PROVENANCE. Every entry is a published price RANGE from a consumer cost
 * guide, transcribed on RETRIEVED_ON. None is a contractor quote, a
 * government statistic or a local price, so every entry is PROVISIONAL and
 * the UI says so. Two levels of checking are recorded per source:
 *   - "page":   the figure was read on the source page itself.
 *   - "search": the figure was reported by a web search summary and the
 *               source page could not be opened to confirm it.
 * No free, readable source of state- or metro-level construction PRICES
 * was found, so these stay national. Labor is adjusted by state wage
 * levels (stateLabor.ts, BLS data) or by the user's own figure.
 *
 * To change a price, change it here with its source. Nothing else in the
 * app holds a renovation unit price.
 */

export const RETRIEVED_ON = "2026-12-18";
export const PRICE_REGION = "United States (national range)";
export const PRICE_CURRENCY = "USD";

export type Verification = "page" | "search";

export interface PriceSource {
  name: string;
  /** Absent when the originating page could not be identified with confidence. */
  url?: string;
  /** Date the source itself states, where it states one. */
  sourceDate: string;
  verification: Verification;
}

export const PRICE_SOURCES = {
  homelightCabinets: {
    name: "HomeLight, cost of kitchen cabinets installed",
    url: "https://homelight.com/blog/cost-of-kitchen-cabinets-installed/",
    sourceDate: "published 6 Jan 2026",
    verification: "page",
  },
  inchTileFloor: {
    name: "Inch Calculator, tile floor cost",
    url: "https://www.inchcalculator.com/tile-floor-cost/",
    sourceDate: "page stamped 18 Jul 2023",
    verification: "page",
  },
  inchRefacing: {
    name: "Inch Calculator, cabinet refacing cost guide",
    url: "https://www.inchcalculator.com/cabinet-refacing-cost-guide/",
    sourceDate: "page stamped 5 Sep 2023",
    verification: "page",
  },
  inchKitchen: {
    name: "Inch Calculator, kitchen remodel cost guide",
    url: "https://www.inchcalculator.com/kitchen-remodel-cost-guide/",
    sourceDate: "page stamped 7 Sep 2023",
    verification: "page",
  },
  fixrCountertops: {
    name: "Fixr, kitchen countertop cost",
    url: "https://www.fixr.com/costs/install-kitchen-countertop",
    sourceDate: "2026 guide",
    verification: "search",
  },
  inchCountertops: {
    name: "Inch Calculator, new countertop cost guide",
    url: "https://www.inchcalculator.com/new-countertop-cost-guide/",
    sourceDate: "2026 guide",
    verification: "search",
  },
  blockCountertops: {
    name: "Block Renovation, cost of replacing kitchen countertops",
    url: "https://www.blockrenovation.com/guides/how-much-does-replacing-kitchen-countertops-cost-in-2025",
    sourceDate: "2026 guide",
    verification: "search",
  },
  homeguidePorcelain: {
    name: "HomeGuide, porcelain countertops cost",
    url: "https://homeguide.com/costs/porcelain-countertops-cost",
    sourceDate: "not stated",
    verification: "search",
  },
  homeguideDemolition: {
    name: "HomeGuide, kitchen demolition cost",
    url: "https://homeguide.com/costs/kitchen-demolition-cost",
    sourceDate: "not stated",
    verification: "search",
  },
  homeadvisorBacksplash: {
    name: "HomeAdvisor, tile backsplash installation cost",
    url: "https://www.homeadvisor.com/cost/kitchens/tile-backsplash-install",
    sourceDate: "not stated",
    verification: "search",
  },
  homeadvisorPainting: {
    name: "HomeAdvisor, cost to paint a kitchen",
    url: "https://www.homeadvisor.com/cost/painting/paint-kitchen",
    sourceDate: "2025 guide",
    verification: "search",
  },
  homeguideRemodel: {
    name: "HomeGuide, kitchen remodel cost",
    url: "https://homeguide.com/costs/kitchen-remodel-cost",
    sourceDate: "not stated",
    verification: "search",
  },
  latestcostAppliances: {
    name: "LatestCost, average cost for a kitchen appliance package",
    url: "https://latestcost.com/average-cost-kitchen-appliance-package/",
    sourceDate: "2026 guide",
    verification: "search",
  },
  latestcostPermit: {
    name: "LatestCost, kitchen remodel permit cost in the U.S.",
    url: "https://latestcost.com/kitchen-remodel-permit-cost-u-s/",
    sourceDate: "2026 guide",
    verification: "search",
  },
  searchFlooring: {
    name: "Consumer flooring cost guides (web search summary; originating page not confirmed)",
    sourceDate: "2026 search",
    verification: "search",
  },
  searchCabinetPainting: {
    name: "Cabinet painting cost guides (web search summary; originating page not confirmed)",
    sourceDate: "2026 search",
    verification: "search",
  },
  searchKitchenTrades: {
    name: "Kitchen remodel cost guides (web search summary; originating page not confirmed)",
    sourceDate: "2026 search",
    verification: "search",
  },
} as const satisfies Record<string, PriceSource>;

export type PriceSourceId = keyof typeof PRICE_SOURCES;

export type QuantityKey = "floorArea" | "cabinetRun" | "countertopArea" | "backsplashArea" | "wallArea" | "ceilingArea" | "lightFixtures";
export type PriceUnit = "sq ft" | "linear ft" | "each" | "job";

export type CostCategory =
  | "demolition" | "cabinetry" | "worktops" | "flooring" | "walls"
  | "plumbing" | "electrical" | "appliances" | "finishing" | "permits";

export const CATEGORY_LABELS: Record<CostCategory, string> = {
  demolition: "Demolition & disposal",
  cabinetry: "Cabinetry",
  worktops: "Countertops",
  flooring: "Flooring",
  walls: "Walls",
  plumbing: "Plumbing",
  electrical: "Electrical & lighting",
  appliances: "Appliances",
  finishing: "Finishing",
  permits: "Permits",
};

export const QUALITY_TIERS = ["budget", "standard", "mid_range", "premium", "luxury"] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export const QUALITY_LABELS: Record<QualityTier, string> = {
  budget: "Budget",
  standard: "Standard",
  mid_range: "Mid-range",
  premium: "Premium",
  luxury: "Luxury",
};

export interface PriceEntry {
  label: string;
  category: CostCategory;
  unit: PriceUnit;
  /** Which measured quantity multiplies the unit price; absent for "job" items (quantity 1). */
  quantityKey?: QuantityKey;
  /** Published installed range (materials + labor) per unit, unless `materialsOnly`. */
  low: number;
  high: number;
  /**
   * Published ranges per quality tier, where the source gives tiers instead
   * of one range. When present it replaces the even five-band split.
   */
  tierRanges?: Record<QualityTier, readonly [number, number]>;
  /** Share of the installed price that is labor. */
  laborShare: number;
  /** "source": derived from the source's own labor figure. "assumption": Evalative's split, not sourced. */
  laborShareBasis: "source" | "assumption";
  source: PriceSourceId;
  note?: string;
}

const APPLIANCE_BUDGET = [2000, 3500] as const;
const APPLIANCE_MID = [4000, 7000] as const;
const APPLIANCE_PREMIUM = [8000, 15000] as const;

export const PRICE_TABLE = {
  // Demolition ------------------------------------------------------------
  demolition: {
    label: "Strip out existing kitchen and dispose", category: "demolition", unit: "sq ft", quantityKey: "floorArea",
    low: 5, high: 12.5, laborShare: 0.9, laborShareBasis: "assumption", source: "homeguideDemolition",
    note: "Applied to the kitchen floor area whenever cabinets, countertops or flooring are replaced.",
  },
  // Cabinetry -------------------------------------------------------------
  cabinetsRepaint: {
    label: "Repaint existing cabinets", category: "cabinetry", unit: "linear ft", quantityKey: "cabinetRun",
    low: 30, high: 60, laborShare: 0.8, laborShareBasis: "assumption", source: "searchCabinetPainting",
  },
  cabinetsReface: {
    label: "Replace cabinet doors and fronts (reface)", category: "cabinetry", unit: "linear ft", quantityKey: "cabinetRun",
    low: 90, high: 500, laborShare: 0.4, laborShareBasis: "assumption", source: "inchRefacing",
    note: "Laminate $90-$110, veneer $150-$200, solid wood $200-$500 per linear ft.",
  },
  cabinetsStock: {
    label: "New stock cabinets", category: "cabinetry", unit: "linear ft", quantityKey: "cabinetRun",
    low: 100, high: 300, laborShare: 0.35, laborShareBasis: "assumption", source: "homelightCabinets",
  },
  cabinetsSemiCustom: {
    label: "New semi-custom cabinets", category: "cabinetry", unit: "linear ft", quantityKey: "cabinetRun",
    low: 200, high: 650, laborShare: 0.3, laborShareBasis: "assumption", source: "homelightCabinets",
  },
  cabinetsCustom: {
    label: "New custom cabinets", category: "cabinetry", unit: "linear ft", quantityKey: "cabinetRun",
    low: 500, high: 1200, laborShare: 0.25, laborShareBasis: "assumption", source: "homelightCabinets",
  },
  // Worktops (installed, per sq ft) -----------------------------------------
  worktopLaminate: {
    label: "Laminate countertop", category: "worktops", unit: "sq ft", quantityKey: "countertopArea",
    low: 15, high: 60, laborShare: 0.4, laborShareBasis: "assumption", source: "fixrCountertops",
  },
  worktopWood: {
    label: "Wood (butcher block) countertop", category: "worktops", unit: "sq ft", quantityKey: "countertopArea",
    low: 30, high: 280, laborShare: 0.3, laborShareBasis: "assumption", source: "blockCountertops",
    note: "Standard edge-grain maple or oak sits around $60-$100; custom end-grain walnut reaches $200-$280.",
  },
  worktopQuartz: {
    label: "Quartz countertop", category: "worktops", unit: "sq ft", quantityKey: "countertopArea",
    low: 50, high: 150, laborShare: 0.25, laborShareBasis: "assumption", source: "inchCountertops",
  },
  worktopGranite: {
    label: "Granite countertop", category: "worktops", unit: "sq ft", quantityKey: "countertopArea",
    low: 70, high: 230, laborShare: 0.25, laborShareBasis: "assumption", source: "blockCountertops",
  },
  worktopMarble: {
    label: "Marble countertop", category: "worktops", unit: "sq ft", quantityKey: "countertopArea",
    low: 50, high: 200, laborShare: 0.25, laborShareBasis: "assumption", source: "fixrCountertops",
  },
  worktopPorcelain: {
    label: "Porcelain slab countertop", category: "worktops", unit: "sq ft", quantityKey: "countertopArea",
    low: 50, high: 120, laborShare: 0.3, laborShareBasis: "assumption", source: "homeguidePorcelain",
  },
  // Flooring (installed, per sq ft) -----------------------------------------
  floorCeramic: {
    label: "Ceramic tile floor", category: "flooring", unit: "sq ft", quantityKey: "floorArea",
    low: 9, high: 25, laborShare: 0.45, laborShareBasis: "source", source: "inchTileFloor",
    note: "Source gives $9-$25 installed for porcelain or floor-rated ceramic, of which labor is about $5-$9.",
  },
  floorPorcelain: {
    label: "Porcelain tile floor", category: "flooring", unit: "sq ft", quantityKey: "floorArea",
    low: 9, high: 25, laborShare: 0.45, laborShareBasis: "source", source: "inchTileFloor",
    note: "Same published range as ceramic: the source does not price them separately.",
  },
  floorStone: {
    label: "Natural stone floor", category: "flooring", unit: "sq ft", quantityKey: "floorArea",
    low: 10, high: 50, laborShare: 0.4, laborShareBasis: "assumption", source: "inchTileFloor",
    note: "Search summaries give $10-$25; the source page says high-end stone can reach $50.",
  },
  floorEngineeredWood: {
    label: "Engineered wood floor", category: "flooring", unit: "sq ft", quantityKey: "floorArea",
    low: 6, high: 15, laborShare: 0.4, laborShareBasis: "assumption", source: "searchFlooring",
  },
  floorVinyl: {
    label: "Luxury vinyl plank floor", category: "flooring", unit: "sq ft", quantityKey: "floorArea",
    low: 3, high: 10, laborShare: 0.45, laborShareBasis: "assumption", source: "searchFlooring",
  },
  // Walls -------------------------------------------------------------------
  backsplash: {
    label: "New tile backsplash", category: "walls", unit: "sq ft", quantityKey: "backsplashArea",
    low: 15, high: 40, laborShare: 0.55, laborShareBasis: "assumption", source: "homeadvisorBacksplash",
  },
  wallPainting: {
    label: "Paint walls", category: "walls", unit: "sq ft", quantityKey: "wallArea",
    low: 2, high: 6, laborShare: 0.7, laborShareBasis: "source", source: "homeadvisorPainting",
    note: "Source gives $2-$6 with materials, of which labor is $1.50-$4.",
  },
  ceilingWork: {
    label: "Ceiling drywall repair and repaint", category: "walls", unit: "sq ft", quantityKey: "ceilingArea",
    low: 2, high: 6, laborShare: 0.7, laborShareBasis: "assumption", source: "homeguideRemodel",
    note: "Drywall price per sq ft; no ceiling-specific price was found.",
  },
  // Plumbing ------------------------------------------------------------------
  sinkAndTap: {
    label: "New sink and faucet, installed", category: "plumbing", unit: "job",
    low: 600, high: 1060, laborShare: 0.55, laborShareBasis: "assumption", source: "inchKitchen",
    note: "Sink $220-$300 plus plumbing, installation and hardware $380-$400, plus a faucet installed at $160-$360 (search summary).",
  },
  plumbingRelocation: {
    label: "Move water or drain lines", category: "plumbing", unit: "job",
    low: 1000, high: 4000, laborShare: 0.75, laborShareBasis: "assumption", source: "searchKitchenTrades",
  },
  // Electrical ----------------------------------------------------------------
  electricalUpgrade: {
    label: "Kitchen wiring and circuit upgrades", category: "electrical", unit: "job",
    low: 2000, high: 10000, laborShare: 0.7, laborShareBasis: "assumption", source: "searchKitchenTrades",
    note: "A very wide published range: get an electrician's quote before relying on it.",
  },
  lighting: {
    label: "New light fixtures, installed", category: "electrical", unit: "each", quantityKey: "lightFixtures",
    low: 235, high: 325, laborShare: 0.6, laborShareBasis: "assumption", source: "inchKitchen",
  },
  // Appliances ----------------------------------------------------------------
  appliances: {
    label: "Appliance package", category: "appliances", unit: "job",
    low: APPLIANCE_BUDGET[0], high: APPLIANCE_PREMIUM[1],
    tierRanges: { budget: APPLIANCE_BUDGET, standard: APPLIANCE_BUDGET, mid_range: APPLIANCE_MID, premium: APPLIANCE_PREMIUM, luxury: APPLIANCE_PREMIUM },
    laborShare: 0, laborShareBasis: "assumption", source: "latestcostAppliances",
    note: "The source prices three tiers, so Budget and Standard share one range, as do Premium and Luxury. Delivery and hook-up are not included.",
  },
  // Finishing -----------------------------------------------------------------
  island: {
    label: "Kitchen island", category: "finishing", unit: "job",
    low: 4000, high: 8000, laborShare: 0.3, laborShareBasis: "assumption", source: "searchKitchenTrades",
  },
  // Permits -------------------------------------------------------------------
  permit: {
    label: "Building and trade permits", category: "permits", unit: "job",
    low: 200, high: 1500, laborShare: 0, laborShareBasis: "assumption", source: "latestcostPermit",
    note: "Added when plumbing or electrical work is selected or the layout changes. Fees are set by the local building department.",
  },
} as const satisfies Record<string, PriceEntry>;

export type PriceId = keyof typeof PRICE_TABLE;

/**
 * The slice of an entry's published range that a quality tier uses.
 * Without tier-specific prices the range is split into five equal bands,
 * Budget at the bottom and Luxury at the top; the expected price is the
 * middle of the band.
 */
export function tierBand(entry: PriceEntry, tier: QualityTier): { low: number; expected: number; high: number } {
  if (entry.tierRanges) {
    const [low, high] = entry.tierRanges[tier];
    return { low, expected: (low + high) / 2, high };
  }
  const index = QUALITY_TIERS.indexOf(tier);
  const step = (entry.high - entry.low) / QUALITY_TIERS.length;
  const low = entry.low + step * index;
  const high = low + step;
  return { low, expected: (low + high) / 2, high };
}
