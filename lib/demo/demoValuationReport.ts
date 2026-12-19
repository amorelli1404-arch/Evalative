/**
 * lib/demo/demoValuationReport.ts
 *
 * Demo stand-in for GET /properties/{id}/valuation-report. Location-specific
 * sections (flood, price trend, market conditions, neighbourhood, sales
 * comparison) are sized to the sample property and its demo listings; the
 * two national series (mortgage rates, construction costs) come from a
 * captured response. Every attribution string starts with "Demo data".
 */

import type { ValuationReport } from "../api/client";
import { DEFAULT_ASSUMPTIONS, type CompProperty, type PropertyAssumptions } from "../premiumTypes";
import { MARKET_CONDITION_RULES } from "../publicMarketData";
import { SAMPLE_COMPS } from "../sampleData";
import { median, roundDecimals, roundTo } from "./demoMath";
import { buildDemoComparables } from "./demoMarketData";
import {
  buildDemoMetroTrend,
  buildDemoNeighbourhoodTrend,
  demoAnnualPriceGrowthPercent,
  DEMO_PRICE_INDEX_ATTRIBUTION,
} from "./demoPriceIndex";
import { buildDemoConstructionCosts, buildDemoMortgageRates } from "./demoRates";
import { buildDemoSalesComparison } from "./demoSalesComparison";
import { DEMO_AS_OF_DATE, DEMO_AS_OF_MONTH, DEMO_AVM_CONFIDENCE, DEMO_SUBJECT, demoMonthlyRent, demoValueEstimate } from "./demoSubject";
import { DEMO_ATTRIBUTION_PREFIX } from "./mode";

type DemoMarketConditions = NonNullable<ValuationReport["market_conditions"]>;
type DemoNeighbourhood = NonNullable<ValuationReport["neighborhood"]>;

export const DEMO_MARKET_CONDITIONS_ATTRIBUTION = `${DEMO_ATTRIBUTION_PREFIX} — illustrative local listing figures for the sample property, not a real ZIP code.`;
export const DEMO_NEIGHBOURHOOD_ATTRIBUTION = `${DEMO_ATTRIBUTION_PREFIX} — illustrative neighbourhood figures for the sample property, not survey results.`;

/** Listing-market inputs that have no counterpart in the sample comparables. */
const DEMO_LISTING_MARKET = {
  activeListingCount: 42,
  activeListingCountYoyPct: -6.5,
  medianListingPriceYoyPct: 3.4,
  medianDaysOnMarketYoyPct: -8,
  priceReducedShare: 0.12,
  pendingRatio: 0.55,
} as const;

/** Earlier months as a share of the latest month, oldest first; the latest month is added from the comps. */
const DEMO_MARKET_HISTORY: readonly { month: string; priceShare: number; domShare: number; listingShare: number }[] = [
  { month: "2026-06-01", priceShare: 0.982, domShare: 1.22, listingShare: 1.14 },
  { month: "2026-07-01", priceShare: 0.986, domShare: 1.17, listingShare: 1.1 },
  { month: "2026-08-01", priceShare: 0.99, domShare: 1.11, listingShare: 1.07 },
  { month: "2026-09-01", priceShare: 0.994, domShare: 1.06, listingShare: 1.05 },
  { month: "2026-10-01", priceShare: 0.997, domShare: 1.0, listingShare: 1.02 },
];

/** Neighbourhood inputs with no counterpart in the assumptions. */
const DEMO_NEIGHBOURHOOD_INPUTS = {
  acsYear: 2024,
  medianHouseholdIncome: 86000,
  ownerOccupiedShare: 0.64,
  /** Neighbourhood median home value as a share of the median demo listing price. */
  homeValueShareOfListings: 0.96,
  /** Median gross rent (all unit sizes) as a share of the demo rent for this home. */
  grossRentShareOfSubjectRent: 0.8,
} as const;

const PRICE_ROUNDING_STEP = 1000;
const RENT_ROUNDING_STEP = 10;
const TAX_ROUNDING_STEP = 10;
const PERCENT = 100;

/** Signals and label on the same thresholds as lib/publicMarketData.ts MARKET_CONDITION_RULES. */
export function classifyDemoMarket(medianDaysOnMarket: number | null, priceReducedShare: number, pendingRatio: number) {
  const R = MARKET_CONDITION_RULES;
  const cutPercent = priceReducedShare * PERCENT;
  const seller: string[] = [];
  const buyer: string[] = [];
  if (medianDaysOnMarket !== null && medianDaysOnMarket < R.fastDomDays) seller.push("homes_selling_fast");
  if (medianDaysOnMarket !== null && medianDaysOnMarket > R.slowDomDays) buyer.push("homes_sitting_longer");
  if (cutPercent < R.lowPriceCutSharePercent) seller.push("few_price_cuts");
  if (cutPercent > R.highPriceCutSharePercent) buyer.push("many_price_cuts");
  if (pendingRatio > R.highPendingRatio) seller.push("strong_pending_demand");
  if (pendingRatio < R.lowPendingRatio) buyer.push("weak_pending_demand");
  const label = seller.length > buyer.length ? "seller_favored" : buyer.length > seller.length ? "buyer_favored" : "balanced";
  return { label, signals: seller.concat(buyer) };
}

function scaled(value: number | null, share: number, step: number): number | null {
  return value === null ? null : roundTo(value * share, step);
}

export function buildDemoMarketConditions(comps: CompProperty[] = SAMPLE_COMPS): DemoMarketConditions {
  const M = DEMO_LISTING_MARKET;
  const medianPrice = median(comps.map((c) => c.salePrice));
  const medianPerSqft = median(comps.filter((c) => c.sqft > 0).map((c) => c.salePrice / c.sqft));
  const medianDom = median(comps.map((c) => c.daysOnMarket));
  const reading = classifyDemoMarket(medianDom, M.priceReducedShare, M.pendingRatio);
  const earlier = DEMO_MARKET_HISTORY.map((h) => ({
    month: h.month,
    median_listing_price: scaled(medianPrice, h.priceShare, PRICE_ROUNDING_STEP),
    median_days_on_market: scaled(medianDom, h.domShare, 1),
    active_listing_count: Math.round(M.activeListingCount * h.listingShare),
  }));
  const latest = {
    month: DEMO_AS_OF_MONTH,
    median_listing_price: medianPrice,
    median_days_on_market: medianDom,
    active_listing_count: M.activeListingCount,
  };
  return {
    zip_code: DEMO_SUBJECT.zipCode,
    as_of_month: DEMO_AS_OF_MONTH,
    median_listing_price: medianPrice,
    median_listing_price_yoy_pct: M.medianListingPriceYoyPct,
    median_listing_price_per_sqft: medianPerSqft === null ? null : Math.round(medianPerSqft),
    active_listing_count: M.activeListingCount,
    active_listing_count_yoy_pct: M.activeListingCountYoyPct,
    median_days_on_market: medianDom,
    median_days_on_market_yoy_pct: M.medianDaysOnMarketYoyPct,
    price_reduced_share: M.priceReducedShare,
    pending_ratio: M.pendingRatio,
    low_sample_warning: false,
    conditions_label: reading.label,
    conditions_signals: reading.signals,
    history: earlier.concat(latest),
    attribution: DEMO_MARKET_CONDITIONS_ATTRIBUTION,
  };
}

/**
 * Neighbourhood figures. The effective tax rate is the sample property's
 * default property-tax assumption, and the estimated bill applies that rate
 * to the demo valuation -- the same derivation the backend uses.
 */
export function buildDemoNeighbourhood(assumptions: PropertyAssumptions, comps: CompProperty[] = SAMPLE_COMPS): DemoNeighbourhood {
  const N = DEMO_NEIGHBOURHOOD_INPUTS;
  const taxRatePct = DEFAULT_ASSUMPTIONS.annualPropertyTaxPercent;
  const medianHomeValue = scaled(median(comps.map((c) => c.salePrice)), N.homeValueShareOfListings, PRICE_ROUNDING_STEP);
  const estimate = demoValueEstimate(assumptions, comps).value;
  return {
    acs_year: N.acsYear,
    median_home_value: medianHomeValue,
    median_household_income: N.medianHouseholdIncome,
    median_real_estate_taxes: scaled(medianHomeValue, taxRatePct / PERCENT, TAX_ROUNDING_STEP),
    median_gross_rent: roundTo(demoMonthlyRent(assumptions) * N.grossRentShareOfSubjectRent, RENT_ROUNDING_STEP),
    owner_occupied_share: N.ownerOccupiedShare,
    effective_tax_rate_pct: roundDecimals(taxRatePct, 2),
    estimated_annual_property_tax: scaled(estimate, taxRatePct / PERCENT, TAX_ROUNDING_STEP),
    attribution: DEMO_NEIGHBOURHOOD_ATTRIBUTION,
  };
}

/** Outside the high-risk area, with the lookup marked as found so the reading is not "unknown". */
function buildDemoFlood(): ValuationReport["flood"] {
  return {
    lookup_status: "zone_found",
    zone: "X",
    zone_subtype: null,
    in_special_flood_hazard_area: false,
    base_flood_elevation_ft: null,
    flood_insurance_likely_required: false,
  };
}

function buildDemoLocation(): ValuationReport["location"] {
  return {
    census_tract_geoid: null,
    county_fips: null,
    metro_code: null,
    metro_name: DEMO_SUBJECT.metroName,
    latitude: DEMO_SUBJECT.latitude,
    longitude: DEMO_SUBJECT.longitude,
  };
}

export function buildDemoValuationReport(assumptions: PropertyAssumptions, comps: CompProperty[] = SAMPLE_COMPS): ValuationReport {
  const estimate = demoValueEstimate(assumptions, comps);
  return {
    location: buildDemoLocation(),
    flood: buildDemoFlood(),
    price_trend: {
      neighborhood: buildDemoNeighbourhoodTrend(),
      metro: buildDemoMetroTrend(),
      attribution: DEMO_PRICE_INDEX_ATTRIBUTION,
    },
    market_conditions: buildDemoMarketConditions(comps),
    neighborhood: buildDemoNeighbourhood(assumptions, comps),
    construction_costs: buildDemoConstructionCosts(),
    mortgage_rates: buildDemoMortgageRates(),
    sales_comparison: buildDemoSalesComparison({
      subject: { livingAreaSqft: assumptions.livingAreaSqft, bedrooms: DEMO_SUBJECT.bedrooms, bathrooms: DEMO_SUBJECT.bathrooms },
      comparables: buildDemoComparables(comps),
      avmValue: estimate.value,
      avmConfidence: estimate.value === null ? null : DEMO_AVM_CONFIDENCE,
      annualPriceGrowthPercent: demoAnnualPriceGrowthPercent(),
      asOfDate: DEMO_AS_OF_DATE,
    }),
  };
}
