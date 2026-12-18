/**
 * lib/publicMarketData.ts
 *
 * Small, pure readings of the free public datasets the backend's
 * /valuation-report endpoint returns (Freddie Mac PMMS rates, FEMA flood
 * zones). Kept out of the components so the thresholds are unit-tested and
 * stated in one place.
 */

export interface RatePoint {
  week_ending: string;
  rate_percent: number;
}

export interface RateHistorySummary {
  currentRatePercent: number;
  latestWeek: string;
  /** Change versus four weeks before the latest point (~30 days); null if the history is shorter. */
  change4wPctPoints: number | null;
  /** Change across the whole history returned (up to 52 weeks); null for a single point. */
  change52wPctPoints: number | null;
}

/** Weekly points between the latest rate and the one compared against for the ~30-day change. */
export const RATE_LOOKBACK_WEEKS = 4;

export function summarizeRateHistory(points: readonly RatePoint[]): RateHistorySummary | null {
  if (points.length === 0) return null;
  const latest = points[points.length - 1];
  const fourWeeksBack = points.length > RATE_LOOKBACK_WEEKS ? points[points.length - 1 - RATE_LOOKBACK_WEEKS] : null;
  return {
    currentRatePercent: latest.rate_percent,
    latestWeek: latest.week_ending,
    change4wPctPoints: fourWeeksBack ? latest.rate_percent - fourWeeksBack.rate_percent : null,
    change52wPctPoints: points.length > 1 ? latest.rate_percent - points[0].rate_percent : null,
  };
}

export interface FloodLookup {
  lookup_status: string | null;
  zone: string | null;
  zone_subtype: string | null;
  in_special_flood_hazard_area: boolean | null;
  base_flood_elevation_ft: number | null;
  flood_insurance_likely_required: boolean | null;
}

export type FloodTone = "risk" | "positive" | "neutral" | "unknown";

export interface FloodReading {
  tone: FloodTone;
  title: string;
  meaning: string;
}

export function describeFloodZone(flood: FloodLookup): FloodReading {
  if (flood.lookup_status === "zone_found" && flood.zone) {
    if (flood.in_special_flood_hazard_area) {
      return {
        tone: "risk",
        title: `FEMA flood zone ${flood.zone} — Special Flood Hazard Area`,
        meaning:
          "Mapped as having at least a 1% chance of flooding in any year. Lenders backing a federally regulated mortgage require flood insurance here, which adds a running cost.",
      };
    }
    return {
      tone: "positive",
      title: `FEMA flood zone ${flood.zone} — outside the high-risk area`,
      meaning: "Mapped outside FEMA's Special Flood Hazard Area, so flood insurance is not normally required by lenders. Lower risk is not no risk.",
    };
  }
  if (flood.lookup_status === "no_mapped_hazard") {
    return {
      tone: "neutral",
      title: "No mapped flood hazard",
      meaning: "FEMA's flood map has no hazard zone at this point. That can mean low risk or simply that the area has not been mapped in detail.",
    };
  }
  return {
    tone: "unknown",
    title: "Flood zone not available",
    meaning: "The FEMA flood map lookup has not returned a result for this address yet, so no flood risk is shown — not even a low one.",
  };
}

/** Mirrors core/local_market.py's classify_market_conditions thresholds (backend). */
export const MARKET_CONDITION_RULES = {
  fastDomDays: 30,
  slowDomDays: 60,
  lowPriceCutSharePercent: 15,
  highPriceCutSharePercent: 30,
  lowPendingRatio: 0.2,
  highPendingRatio: 0.5,
} as const;

const R = MARKET_CONDITION_RULES;

const CONDITION_LABELS: Record<string, string> = {
  seller_favored: "A market that favours sellers",
  balanced: "A balanced market",
  buyer_favored: "A market that favours buyers",
};

const SIGNAL_LABELS: Record<string, string> = {
  homes_selling_fast: `Homes are selling fast — a median under ${R.fastDomDays} days on market`,
  homes_sitting_longer: `Homes are sitting longer — a median over ${R.slowDomDays} days on market`,
  few_price_cuts: `Few sellers are cutting prices — under ${R.lowPriceCutSharePercent}% of listings`,
  many_price_cuts: `Many sellers are cutting prices — over ${R.highPriceCutSharePercent}% of listings`,
  strong_pending_demand: `Strong demand — pending sales above ${R.highPendingRatio} of active listings`,
  weak_pending_demand: `Weak demand — pending sales below ${R.lowPendingRatio} of active listings`,
};

function humanize(code: string): string {
  const words = code.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function describeMarketConditions(code: string): string {
  return CONDITION_LABELS[code] ?? humanize(code);
}

export function describeMarketSignal(code: string): string {
  return SIGNAL_LABELS[code] ?? humanize(code);
}
