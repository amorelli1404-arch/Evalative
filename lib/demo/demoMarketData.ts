/**
 * lib/demo/demoMarketData.ts
 *
 * Demo stand-in for GET /properties/{id}/market-data, built from the same
 * SAMPLE_COMPS the comparables estimator already uses, so the comparables
 * table, the map and the header all tell one story.
 *
 * Demo listings never carry a real street address: each is named
 * "Demo data · listing N · 0.2 mi away".
 */

import type { ComparableSale, PropertyMarketData } from "../api/client";
import type { CompProperty, PropertyAssumptions } from "../premiumTypes";
import { MARKET_CONDITION_RULES } from "../publicMarketData";
import { SAMPLE_COMPS } from "../sampleData";
import { median, roundDecimals } from "./demoMath";
import { buildDemoRateSnapshot } from "./demoRates";
import { DEMO_AS_OF_DATE, DEMO_AVM_CONFIDENCE, DEMO_SUBJECT, DEMO_TODAY, demoValueEstimate, offsetCoordinates } from "./demoSubject";
import { DEMO_ATTRIBUTION_PREFIX } from "./mode";

const FULL_CIRCLE_DEGREES = 360;
const FIRST_BEARING_DEGREES = 25;
const LARGE_HOME_SQFT = 1900;
const EXTRA_BATH_SQFT = 2000;
const BASE_BEDROOMS = 3;
const BASE_BATHROOMS = 2;
const HALF_BATH = 0.5;
const MAX_CORRELATION = 0.99;
const CORRELATION_LOSS_PER_MILE = 0.1;
const CORRELATION_DECIMALS = 2;
const MS_PER_DAY = 86_400_000;

/** Bedrooms and bathrooms for a demo listing, from its size (the sample comps do not carry them). */
export function demoLayoutForSqft(sqft: number): { bedrooms: number; bathrooms: number } {
  const bedrooms = sqft >= LARGE_HOME_SQFT ? BASE_BEDROOMS + 1 : BASE_BEDROOMS;
  const bathrooms = sqft >= EXTRA_BATH_SQFT ? BASE_BATHROOMS + 1 : sqft >= LARGE_HOME_SQFT ? BASE_BATHROOMS + HALF_BATH : BASE_BATHROOMS;
  return { bedrooms, bathrooms };
}

/** Compass bearing for the nth of `count` listings, spread evenly round the subject. */
export function demoBearing(index: number, count: number): number {
  const step = count > 0 ? FULL_CIRCLE_DEGREES / count : 0;
  return (FIRST_BEARING_DEGREES + index * step) % FULL_CIRCLE_DEGREES;
}

/** A label that can never be read as a real street address. */
export function demoListingAddress(kind: "listing" | "rental", index: number, distanceLabel: string): string {
  return `${DEMO_ATTRIBUTION_PREFIX} · ${kind} ${index + 1} · ${distanceLabel}`;
}

/** The listing date that agrees with the stated days on market at the demo as-of date. */
export function demoListedDate(daysOnMarket: number): string {
  return new Date(DEMO_TODAY.getTime() - daysOnMarket * MS_PER_DAY).toISOString().slice(0, 10);
}

function toDemoComparable(comp: CompProperty, index: number, count: number): ComparableSale {
  const layout = demoLayoutForSqft(comp.sqft);
  const position = offsetCoordinates(DEMO_SUBJECT.latitude, DEMO_SUBJECT.longitude, comp.distanceMiles, demoBearing(index, count));
  return {
    formatted_address: demoListingAddress("listing", index, comp.addressLabel),
    listing_price: comp.salePrice,
    distance_miles: comp.distanceMiles,
    square_footage: comp.sqft,
    bedrooms: layout.bedrooms,
    bathrooms: layout.bathrooms,
    days_on_market: comp.daysOnMarket,
    listed_date: demoListedDate(comp.daysOnMarket),
    correlation: roundDecimals(Math.max(0, MAX_CORRELATION - comp.distanceMiles * CORRELATION_LOSS_PER_MILE), CORRELATION_DECIMALS),
    latitude: position.latitude,
    longitude: position.longitude,
  };
}

/** Inventory reading from the median days on market, on the same thresholds the market-conditions rules use. */
export function demoInventoryLevel(medianDaysOnMarket: number | null): "low" | "medium" | "high" | null {
  if (medianDaysOnMarket === null) return null;
  if (medianDaysOnMarket < MARKET_CONDITION_RULES.fastDomDays) return "low";
  return medianDaysOnMarket > MARKET_CONDITION_RULES.slowDomDays ? "high" : "medium";
}

export function buildDemoComparables(comps: CompProperty[] = SAMPLE_COMPS): ComparableSale[] {
  return comps.map((comp, index) => toDemoComparable(comp, index, comps.length));
}

export function buildDemoMarketData(assumptions: PropertyAssumptions, comps: CompProperty[] = SAMPLE_COMPS): PropertyMarketData {
  const estimate = demoValueEstimate(assumptions, comps);
  const medianDaysOnMarket = median(comps.map((c) => c.daysOnMarket));
  const hasValue = estimate.value !== null;
  return {
    current_avm_value: estimate.value,
    current_avm_confidence: hasValue ? DEMO_AVM_CONFIDENCE : null,
    current_avm_as_of: hasValue ? DEMO_AS_OF_DATE : null,
    current_avm_value_low: estimate.low,
    current_avm_value_high: estimate.high,
    subject_latitude: DEMO_SUBJECT.latitude,
    subject_longitude: DEMO_SUBJECT.longitude,
    comparables: buildDemoComparables(comps),
    mortgage_rate: buildDemoRateSnapshot(),
    market_velocity: {
      median_days_on_market: medianDaysOnMarket,
      comp_count: comps.length,
      estimated_inventory_level: demoInventoryLevel(medianDaysOnMarket),
    },
  };
}
