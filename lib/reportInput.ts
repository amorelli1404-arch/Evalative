/**
 * lib/reportInput.ts
 *
 * Turns what the workspace holds into the two parts of ReportInput that need
 * a decision: the comparables table and the scenario columns. Pure, so both
 * are tested without a browser. The rest of the report is passed straight
 * through by components/dashboard/useReportDocument.ts.
 */

import type { ComparableSale } from "./api/client";
import { explainComparable } from "./comparableRelevance";
import type { MapRelevanceContext } from "./mapListings";
import type { CompProperty, PropertyAssumptions } from "./premiumTypes";
import type { ReportComparable, ReportScenarioColumn } from "./reportDocument";
import { computeScenarioOutcome, stressToAssumptions, type NamedScenario } from "./scenarioCompare";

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
  return listings.map((listing, index) => ({
    address: listing.formatted_address,
    price: listing.listing_price,
    sqft: listing.square_footage,
    distanceMiles: listing.distance_miles,
    daysOnMarket: listing.days_on_market,
    listedDate: listing.listed_date,
    included: findComp(listing, index, comps, isDemo)?.included ?? null,
    relevance: explainComparable(listing, context.subject, context.today, context.options).summary,
  }));
}

export const STANDARD_STRESS_NOTE =
  "No scenarios are saved for this property, so two standard stress tests are shown: the mortgage rate one point higher, and rent 10% lower.";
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
