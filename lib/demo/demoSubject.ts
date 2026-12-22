/**
 * lib/demo/demoSubject.ts
 *
 * Facts about the sample property that the shared assumptions do not hold
 * (bedrooms, bathrooms, year built, a map position), plus the two figures
 * every demo builder anchors on: the demo automated valuation and the demo
 * rent estimate.
 *
 * DEMO_SUBJECT is deliberately a plain object and NOT a `Property` from
 * lib/api/client.ts: it has no id and no data_sync_status, so it cannot be
 * passed anywhere a real, connected property is expected or sent to the API.
 *
 * Anchoring rule: demo "evidence" is derived from SAMPLE_COMPS, the living
 * area and the default rent per square foot -- not from the user's editable
 * home value or rent. Those stay the asking price and rent assumption the
 * evidence is compared against, exactly as with a real property.
 */

import { DEFAULT_ASSUMPTIONS, recalculateEstimateFromComps, type CompProperty, type PropertyAssumptions } from "../premiumTypes";
import { SAMPLE_COMPS } from "../sampleData";
import { calculateCompImpliedRange } from "../workspaceAnalytics";
import { roundDecimals, roundTo } from "./demoMath";

export interface DemoSubject {
  readonly label: string;
  readonly propertyType: string;
  readonly bedrooms: number;
  readonly bathrooms: number;
  readonly yearBuilt: number;
  /** An approximate city-center point, not an address. */
  readonly latitude: number;
  readonly longitude: number;
  readonly city: string;
  readonly state: string;
  /** Not a real ZIP code, so demo figures are never attributed to a real area. */
  readonly zipCode: string;
  readonly metroName: string;
}

export const DEMO_SUBJECT: DemoSubject = {
  label: "Sample property",
  propertyType: "Single-family home",
  bedrooms: 3,
  bathrooms: 2,
  yearBuilt: 1998,
  latitude: 30.25,
  longitude: -97.75,
  city: "Demo city",
  state: "TX",
  zipCode: "00000",
  metroName: "Demo metro area",
};

/** The date demo figures are stated "as of". Fixed, so the builders stay pure. */
export const DEMO_AS_OF_DATE = "2026-12-01";
/** Pass as "today" wherever a demo listing's age is judged, so demo listings do not go stale with the calendar. */
export const DEMO_TODAY = new Date(`${DEMO_AS_OF_DATE}T00:00:00Z`);
export const DEMO_AS_OF_MONTH = "2026-11-01";

/** Demo automated-valuation confidence, on the backend's 0-1 scale. */
export const DEMO_AVM_CONFIDENCE = 0.82;
/** Demo rent-estimate confidence, on the backend's 0-1 scale. */
export const DEMO_RENT_CONFIDENCE = 0.74;

const RENT_ROUNDING_STEP = 5;
const MILES_PER_DEGREE_LATITUDE = 69;
const DEGREES_TO_RADIANS = Math.PI / 180;
const COORDINATE_DECIMALS = 6;

export interface DemoValueEstimate {
  value: number | null;
  low: number | null;
  high: number | null;
}

/**
 * The demo automated valuation: the same comparable-implied estimate the
 * header already shows for the sample property, with the comparable-implied
 * range as its low and high. All null when no comparable is included.
 */
export function demoValueEstimate(assumptions: PropertyAssumptions, comps: CompProperty[] = SAMPLE_COMPS): DemoValueEstimate {
  const usable = comps.filter((c) => c.sqft > 0);
  const value = assumptions.livingAreaSqft > 0 ? recalculateEstimateFromComps(usable, assumptions.livingAreaSqft) : null;
  const range = calculateCompImpliedRange(usable, assumptions.livingAreaSqft);
  if (value === null || range === null) return { value: null, low: null, high: null };
  return { value, low: Math.round(range.low), high: Math.round(range.high) };
}

/** Default rent per square foot of the sample property ($2,400 over 1,900 sq ft). */
export const DEMO_RENT_PER_SQFT = DEFAULT_ASSUMPTIONS.monthlyRent / DEFAULT_ASSUMPTIONS.livingAreaSqft;

/** The demo rent estimate: the sample rent per square foot scaled to the living area. */
export function demoMonthlyRent(assumptions: PropertyAssumptions): number {
  return roundTo(DEMO_RENT_PER_SQFT * Math.max(0, assumptions.livingAreaSqft), RENT_ROUNDING_STEP);
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/**
 * A point `distanceMiles` from the origin on a compass bearing (0 = north,
 * 90 = east). Flat-earth approximation, which is accurate to a few meters
 * at the sub-mile distances the demo comparables use.
 */
export function offsetCoordinates(latitude: number, longitude: number, distanceMiles: number, bearingDeg: number): Coordinates {
  const bearing = bearingDeg * DEGREES_TO_RADIANS;
  const milesPerDegreeLongitude = MILES_PER_DEGREE_LATITUDE * Math.cos(latitude * DEGREES_TO_RADIANS);
  const deltaLatitude = (distanceMiles * Math.cos(bearing)) / MILES_PER_DEGREE_LATITUDE;
  const deltaLongitude = milesPerDegreeLongitude !== 0 ? (distanceMiles * Math.sin(bearing)) / milesPerDegreeLongitude : 0;
  return {
    latitude: roundDecimals(latitude + deltaLatitude, COORDINATE_DECIMALS),
    longitude: roundDecimals(longitude + deltaLongitude, COORDINATE_DECIMALS),
  };
}
