/**
 * lib/demo/demoMarketIntelligence.ts
 *
 * Demo stand-in for GET /properties/{id}/market-intelligence: rental
 * listings around the sample property, a state price index and a short
 * history of the rent estimate. Rents are sized from the demo rent estimate
 * (sample rent per square foot x living area), so the rental comparables
 * imply the same rent the demo investment metrics use.
 */

import type { MarketIntelligence, PriceTrend, RentalComparable, RentalTrend } from "../api/client";
import type { PropertyAssumptions } from "../premiumTypes";
import { roundDecimals, roundTo } from "./demoMath";
import { demoListingAddress } from "./demoMarketData";
import { buildDemoMetroTrend, DEMO_PRICE_INDEX_ATTRIBUTION } from "./demoPriceIndex";
import { DEMO_RENT_PER_SQFT, DEMO_SUBJECT, demoMonthlyRent, offsetCoordinates } from "./demoSubject";

interface RentalTemplate {
  /** Size relative to the subject's living area. */
  sizeFactor: number;
  /** Rent per square foot relative to the sample rent per square foot. */
  rentPerSqftFactor: number;
  bedrooms: number;
  bathrooms: number;
  distanceMiles: number;
  /** Compass bearing from the subject, chosen to sit between the demo sale listings. */
  bearingDeg: number;
  daysOnMarket: number;
  listedDate: string;
}

/** Six listings whose rent per square foot is centered on the sample figure (median factor 1.0). */
const RENTAL_TEMPLATES: readonly RentalTemplate[] = [
  { sizeFactor: 0.97, rentPerSqftFactor: 1.0, bedrooms: 3, bathrooms: 2, distanceMiles: 0.2, bearingDeg: 60, daysOnMarket: 12, listedDate: "2026-11-14" },
  { sizeFactor: 0.92, rentPerSqftFactor: 1.04, bedrooms: 3, bathrooms: 2, distanceMiles: 0.3, bearingDeg: 130, daysOnMarket: 9, listedDate: "2026-11-20" },
  { sizeFactor: 1.05, rentPerSqftFactor: 0.96, bedrooms: 4, bathrooms: 2.5, distanceMiles: 0.4, bearingDeg: 200, daysOnMarket: 21, listedDate: "2026-11-02" },
  { sizeFactor: 1.0, rentPerSqftFactor: 1.0, bedrooms: 3, bathrooms: 2, distanceMiles: 0.5, bearingDeg: 265, daysOnMarket: 16, listedDate: "2026-10-28" },
  { sizeFactor: 0.88, rentPerSqftFactor: 1.07, bedrooms: 3, bathrooms: 1.5, distanceMiles: 0.6, bearingDeg: 320, daysOnMarket: 7, listedDate: "2026-11-24" },
  { sizeFactor: 1.1, rentPerSqftFactor: 0.93, bedrooms: 4, bathrooms: 3, distanceMiles: 0.7, bearingDeg: 350, daysOnMarket: 27, listedDate: "2026-10-19" },
];

const SQFT_ROUNDING_STEP = 10;
const RENT_ROUNDING_STEP = 25;
const MAX_CORRELATION = 0.98;
const CORRELATION_LOSS_PER_MILE = 0.1;
const CORRELATION_DECIMALS = 2;

/** Rent estimate over the last six months, as a share of today's demo rent. */
const RENT_HISTORY: readonly { recordedAt: string; shareOfCurrent: number }[] = [
  { recordedAt: "2026-07-01", shareOfCurrent: 0.965 },
  { recordedAt: "2026-08-01", shareOfCurrent: 0.972 },
  { recordedAt: "2026-09-01", shareOfCurrent: 0.981 },
  { recordedAt: "2026-10-01", shareOfCurrent: 0.988 },
  { recordedAt: "2026-11-01", shareOfCurrent: 0.995 },
  { recordedAt: "2026-12-01", shareOfCurrent: 1 },
];
const RENT_HISTORY_ROUNDING_STEP = 5;

function toRentalComparable(template: RentalTemplate, index: number, subjectSqft: number): RentalComparable {
  const sqft = roundTo(subjectSqft * template.sizeFactor, SQFT_ROUNDING_STEP);
  const rent = roundTo(sqft * DEMO_RENT_PER_SQFT * template.rentPerSqftFactor, RENT_ROUNDING_STEP);
  const position = offsetCoordinates(DEMO_SUBJECT.latitude, DEMO_SUBJECT.longitude, template.distanceMiles, template.bearingDeg);
  return {
    formatted_address: demoListingAddress("rental", index, `${template.distanceMiles} mi away`),
    listing_rent: rent,
    distance_miles: template.distanceMiles,
    square_footage: sqft,
    bedrooms: template.bedrooms,
    bathrooms: template.bathrooms,
    days_on_market: template.daysOnMarket,
    listed_date: template.listedDate,
    correlation: roundDecimals(MAX_CORRELATION - template.distanceMiles * CORRELATION_LOSS_PER_MILE, CORRELATION_DECIMALS),
    latitude: position.latitude,
    longitude: position.longitude,
  };
}

export function buildDemoRentalComparables(assumptions: PropertyAssumptions): RentalComparable[] {
  const subjectSqft = Math.max(0, assumptions.livingAreaSqft);
  return RENTAL_TEMPLATES.map((template, index) => toRentalComparable(template, index, subjectSqft));
}

export function buildDemoStatePriceTrend(): PriceTrend {
  const metro = buildDemoMetroTrend();
  return {
    state: DEMO_SUBJECT.state,
    points: metro.points.map((point) => ({ quarter_end: point.period_end, index_value: point.index_value })),
    source: DEMO_PRICE_INDEX_ATTRIBUTION,
    has_sufficient_history: true,
  };
}

export function buildDemoRentalTrend(assumptions: PropertyAssumptions): RentalTrend {
  const currentRent = demoMonthlyRent(assumptions);
  return {
    points: RENT_HISTORY.map((entry) => ({
      recorded_at: entry.recordedAt,
      monthly_rent: roundTo(currentRent * entry.shareOfCurrent, RENT_HISTORY_ROUNDING_STEP),
    })),
    has_sufficient_history: true,
  };
}

export function buildDemoMarketIntelligence(assumptions: PropertyAssumptions): MarketIntelligence {
  return {
    rental_comparables: buildDemoRentalComparables(assumptions),
    price_trend: buildDemoStatePriceTrend(),
    rental_trend: buildDemoRentalTrend(assumptions),
  };
}
