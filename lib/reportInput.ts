/**
 * lib/reportInput.ts
 *
 * Turns what the workspace holds into the parts of ReportInput that need a
 * decision: the comparables table, the scenario columns, the rental check,
 * the local market figures and the list of sources. Pure, so all are tested
 * without a browser. Callers pass live data only: anything undefined or null
 * here is reported as not available, never filled in. The rest of the report
 * is passed straight through by components/dashboard/useReportDocument.ts.
 */

import type { ComparableSale, MarketConditions, RentalComparable } from "./api/client";
import { explainComparable } from "./comparableRelevance";
import type { MapRelevanceContext } from "./mapListings";
import { countsTowardEstimate, type CompProperty, type PropertyAssumptions } from "./premiumTypes";
import type { RentEstimate } from "./rentEstimate";
import type { ReportComparable, ReportMarketInput, ReportRentalInput, ReportScenarioColumn, ReportSourceInput } from "./reportDocument";
import { computeScenarioOutcome, stressToAssumptions, type NamedScenario } from "./scenarioCompare";
import { formatAsOf } from "./sourceMeta";

/** The workspace's copy of a listing, matched on what identifies it; demo listings are relabelled, so they match by position. */
function findComp(listing: ComparableSale, index: number, comps: CompProperty[], isDemo: boolean): CompProperty | undefined {
  if (isDemo) return comps[index];
  return comps.find(
    (comp) => comp.addressLabel === listing.formatted_address && comp.salePrice === listing.listing_price && comp.sqft === listing.square_footage,
  );
}

/**
 * Each listing as a report row. Reads the listings themselves rather than the
 * workspace's copies, which hold 0 for a distance or age that was never
 * reported; here an unreported figure stays null and prints as a dash.
 */
export function reportComparables(listings: ComparableSale[], comps: CompProperty[], isDemo: boolean, context: MapRelevanceContext): ReportComparable[] {
  return listings.map((listing, index) => {
    const comp = findComp(listing, index, comps, isDemo);
    return {
      address: listing.formatted_address,
      price: listing.listing_price,
      sqft: listing.square_footage || null, // 0 means none was reported
      distanceMiles: listing.distance_miles,
      daysOnMarket: listing.days_on_market,
      listedDate: listing.listed_date,
      included: comp ? countsTowardEstimate(comp) : null,
      relevance: explainComparable(listing, context.subject, context.today, context.options).summary,
    };
  });
}

export const STANDARD_STRESS_NOTE =
  "No scenarios are saved for this property, so two standard what-if tests are shown: the mortgage rate one point higher, and rent 10% lower.";
const STRESS_RATE_POINTS = 1;
const STRESS_RENT_PERCENT = -10;

/** The current model first, then the saved scenarios -- or two standard stress tests when none are saved. */
export function reportScenarios(assumptions: PropertyAssumptions, saved: NamedScenario[]): { columns: ReportScenarioColumn[]; note: string | null } {
  const current: ReportScenarioColumn = { name: "Current model", outcome: computeScenarioOutcome(assumptions) };
  if (saved.length > 0) {
    return { columns: [current, ...saved.map((s) => ({ name: s.name, outcome: computeScenarioOutcome(s.assumptions) }))], note: null };
  }
  const atRest = { interestRateDeltaPercent: 0, marketAdjustmentPercent: 0, occupancyRatePercent: 100, holdingPeriodYears: assumptions.holdingYears };
  const rateUp = stressToAssumptions(assumptions, { ...atRest, interestRateDeltaPercent: STRESS_RATE_POINTS });
  const rentDown = stressToAssumptions(assumptions, { ...atRest, marketAdjustmentPercent: STRESS_RENT_PERCENT });
  return {
    columns: [
      current,
      { name: "Rate 1 point higher", outcome: computeScenarioOutcome(rateUp) },
      { name: "Rent 10% lower", outcome: computeScenarioOutcome(rentDown) },
    ],
    note: STANDARD_STRESS_NOTE,
  };
}

/** How far the rent used sits from an estimate, as a percentage of the estimate; null when there is no usable estimate. */
export function rentGapPercent(rentUsed: number, estimate: number): number | null {
  if (!Number.isFinite(rentUsed) || !Number.isFinite(estimate) || estimate <= 0) return null;
  return ((rentUsed - estimate) / estimate) * 100;
}

/**
 * The rent check for the rental part. `estimate` and `rentalComparables` must be
 * live data or undefined; a comparable with no advertised rent is not counted.
 */
export function reportRental(monthlyRent: number, estimate: RentEstimate | null, rentalComparables: RentalComparable[] | undefined): ReportRentalInput {
  const rents = (rentalComparables ?? []).map((comp) => comp.listing_rent).filter((rent): rent is number => rent !== null && Number.isFinite(rent) && rent > 0);
  return {
    rentEstimate: estimate && {
      monthlyRent: estimate.value,
      asOf: estimate.asOf,
      confidence: estimate.confidence,
      rentUsedGapPercent: rentGapPercent(monthlyRent, estimate.value),
    },
    comparables: rents.length > 0 ? { count: rents.length, lowRent: Math.min(...rents), highRent: Math.max(...rents) } : null,
  };
}

/** The ZIP-level figures for the market part; null when the valuation report has none. Pass live data only. */
export function reportMarket(conditions: MarketConditions | null | undefined): ReportMarketInput | null {
  if (!conditions) return null;
  return {
    zipCode: conditions.zip_code,
    asOfMonth: conditions.as_of_month,
    medianListingPrice: conditions.median_listing_price,
    medianListingPriceYoyPct: conditions.median_listing_price_yoy_pct,
    activeListingCount: conditions.active_listing_count,
    activeListingCountYoyPct: conditions.active_listing_count_yoy_pct,
    medianDaysOnMarket: conditions.median_days_on_market,
    medianDaysOnMarketYoyPct: conditions.median_days_on_market_yoy_pct,
    isLowSample: conditions.low_sample_warning,
    attribution: conditions.attribution,
  };
}

/** What each live source returned, as far as the report needs to know. Null or undefined means it returned nothing. */
export interface ReportSourceFacts {
  valuation: { value: number | null; asOf: string | null } | null;
  comparableCount: number;
  /** When the listings were looked up; left out when that is not known. */
  comparablesAsOf?: string | null;
  mortgageRate: { ratePercent: number | null; asOf: string | null; attribution: string | null } | null;
  rentEstimate: { asOf: string | null } | null;
  market: { asOfMonth: string; attribution: string } | null;
}

export const VALUATION_PROVIDER = "RentCast";

/** The line under the comparables: who supplied them, and when they were looked up where that is known. */
export function comparablesSourceNote(isDemo: boolean, lookedUpOn: string | null): string {
  if (isDemo) return "Source: Evalative example set.";
  const date = formatAsOf(lookedUpOn);
  return `Source: ${VALUATION_PROVIDER}.${date ? ` Looked up ${date}.` : ""}`;
}

/** The sources that supplied something, in no particular order; the report lists the rest as not available. */
export function reportSources(facts: ReportSourceFacts): ReportSourceInput[] {
  const { valuation, mortgageRate, rentEstimate, market } = facts;
  const used: (ReportSourceInput | null)[] = [
    valuation && valuation.value !== null && valuation.value > 0 ? { id: "valuation", provider: VALUATION_PROVIDER, asOf: valuation.asOf } : null,
    facts.comparableCount > 0 ? { id: "comparables", provider: VALUATION_PROVIDER, asOf: facts.comparablesAsOf ?? null } : null,
    mortgageRate && mortgageRate.ratePercent !== null ? { id: "mortgage_rate", provider: mortgageRate.attribution, asOf: mortgageRate.asOf } : null,
    rentEstimate ? { id: "rent_estimate", provider: VALUATION_PROVIDER, asOf: rentEstimate.asOf } : null,
    market ? { id: "market", provider: market.attribution, asOf: market.asOfMonth } : null,
  ];
  return used.filter((source): source is ReportSourceInput => source !== null);
}
