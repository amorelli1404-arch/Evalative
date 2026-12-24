import { describe, expect, it } from "vitest";
import { PropertyMarketDataSchema, PropertySchema } from "../api/client";
import { DEFAULT_ASSUMPTIONS, recalculateEstimateFromComps } from "../premiumTypes";
import { SAMPLE_COMPS } from "../sampleData";
import { calculateCompImpliedRange } from "../workspaceAnalytics";
import { buildDemoMarketData, demoBearing, demoListedDate, demoInventoryLevel, demoLayoutForSqft } from "./demoMarketData";
import { buildDemoRateSnapshot, DEMO_CURRENT_MORTGAGE_RATE_PERCENT } from "./demoRates";
import { DEMO_AVM_CONFIDENCE, DEMO_SUBJECT, demoMonthlyRent, demoValueEstimate, offsetCoordinates } from "./demoSubject";
import { unlabelledProviderMentions } from "./testSupport";

describe("buildDemoMarketData", () => {
  const data = buildDemoMarketData(DEFAULT_ASSUMPTIONS);

  it("parses with the real market-data schema and survives the parse unchanged", () => {
    const parsed = PropertyMarketDataSchema.safeParse(data);

    expect(parsed.success, parsed.success ? "" : parsed.error.message).toBe(true);
    expect(parsed.success && parsed.data).toEqual(data);
  });

  it("uses the similar home-implied estimate the header already shows as the demo valuation", () => {
    expect(data.current_avm_value).toBe(recalculateEstimateFromComps(SAMPLE_COMPS, DEFAULT_ASSUMPTIONS.livingAreaSqft));
  });

  it("puts the valuation inside its own low/high range, which is the similar home-implied range", () => {
    const range = calculateCompImpliedRange(SAMPLE_COMPS, DEFAULT_ASSUMPTIONS.livingAreaSqft);

    expect(data.current_avm_value_low).toBe(Math.round(range?.low ?? 0));
    expect(data.current_avm_value_high).toBe(Math.round(range?.high ?? 0));
    expect(data.current_avm_value as number).toBeGreaterThanOrEqual(data.current_avm_value_low as number);
    expect(data.current_avm_value as number).toBeLessThanOrEqual(data.current_avm_value_high as number);
  });

  it("states confidence on the backend's 0-1 scale", () => {
    expect(data.current_avm_confidence).toBe(DEMO_AVM_CONFIDENCE);
    expect(DEMO_AVM_CONFIDENCE).toBeGreaterThan(0);
    expect(DEMO_AVM_CONFIDENCE).toBeLessThanOrEqual(1);
  });

  it("maps every sample home one to one", () => {
    expect(data.comparables).toHaveLength(SAMPLE_COMPS.length);
    data.comparables.forEach((comp, i) => {
      expect(comp.listing_price).toBe(SAMPLE_COMPS[i].salePrice);
      expect(comp.square_footage).toBe(SAMPLE_COMPS[i].sqft);
      expect(comp.days_on_market).toBe(SAMPLE_COMPS[i].daysOnMarket);
      expect(comp.distance_miles).toBe(SAMPLE_COMPS[i].distanceMiles);
      expect(comp.listed_date).toBe(demoListedDate(SAMPLE_COMPS[i].daysOnMarket));
    });
  });

  it("gives every similar home and the subject a map position", () => {
    expect(data.subject_latitude).toBe(DEMO_SUBJECT.latitude);
    expect(data.subject_longitude).toBe(DEMO_SUBJECT.longitude);
    data.comparables.forEach((comp) => {
      expect(typeof comp.latitude).toBe("number");
      expect(typeof comp.longitude).toBe("number");
      expect(typeof comp.bedrooms).toBe("number");
      expect(typeof comp.correlation).toBe("number");
    });
  });

  it("names every listing as sample data and never as a street address", () => {
    data.comparables.forEach((comp) => {
      expect(comp.formatted_address.indexOf("Sample data")).toBe(0);
      expect(comp.formatted_address).not.toMatch(/\d+\s+\w+\s+(St|Ave|Rd|Dr|Ln|Blvd)\b/);
    });
  });

  it("reports market velocity from the similar homes", () => {
    expect(data.market_velocity).toEqual({ median_days_on_market: 18, comp_count: 5, estimated_inventory_level: "low" });
  });

  it("takes the mortgage rate from the demo rate series", () => {
    expect(data.mortgage_rate.current_rate_percent).toBe(DEMO_CURRENT_MORTGAGE_RATE_PERCENT);
    expect(data.mortgage_rate).toEqual(buildDemoRateSnapshot());
  });

  it("scales the valuation with the living area and ignores the user's asking price", () => {
    const larger = buildDemoMarketData({ ...DEFAULT_ASSUMPTIONS, livingAreaSqft: 2400 });
    const pricier = buildDemoMarketData({ ...DEFAULT_ASSUMPTIONS, homeValue: 900000 });

    expect(larger.current_avm_value as number).toBeGreaterThan(data.current_avm_value as number);
    expect(pricier.current_avm_value).toBe(data.current_avm_value);
  });

  it("returns no valuation rather than a made-up one when there are no similar homes", () => {
    const empty = buildDemoMarketData(DEFAULT_ASSUMPTIONS, []);

    expect(PropertyMarketDataSchema.safeParse(empty).success).toBe(true);
    expect(empty.current_avm_value).toBeNull();
    expect(empty.current_avm_confidence).toBeNull();
    expect(empty.current_avm_as_of).toBeNull();
    expect(empty.market_velocity).toEqual({ median_days_on_market: null, comp_count: 0, estimated_inventory_level: null });
  });

  it("does not name a data provider without saying it is sample data", () => {
    expect(unlabelledProviderMentions(data)).toEqual([]);
  });

  it("returns a fresh object each call and leaves SAMPLE_COMPS untouched", () => {
    const before = JSON.stringify(SAMPLE_COMPS);

    const again = buildDemoMarketData(DEFAULT_ASSUMPTIONS);

    expect(again).not.toBe(data);
    expect(again).toEqual(data);
    expect(JSON.stringify(SAMPLE_COMPS)).toBe(before);
  });
});

describe("demo subject", () => {
  it("is not a Property: it has no id and does not parse as one", () => {
    expect(PropertySchema.safeParse(DEMO_SUBJECT).success).toBe(false);
    expect("id" in DEMO_SUBJECT).toBe(false);
    expect("data_sync_status" in DEMO_SUBJECT).toBe(false);
  });

  it("uses a ZIP code that is not a real one", () => {
    expect(DEMO_SUBJECT.zipCode).toBe("00000");
  });

  it("gives the sample rent at the sample living area and scales with size", () => {
    expect(demoMonthlyRent(DEFAULT_ASSUMPTIONS)).toBe(DEFAULT_ASSUMPTIONS.monthlyRent);
    expect(demoMonthlyRent({ ...DEFAULT_ASSUMPTIONS, livingAreaSqft: 950 })).toBe(1200);
    expect(demoMonthlyRent({ ...DEFAULT_ASSUMPTIONS, monthlyRent: 9999 })).toBe(DEFAULT_ASSUMPTIONS.monthlyRent);
  });

  it("returns a null estimate for a non-positive living area", () => {
    expect(demoValueEstimate({ ...DEFAULT_ASSUMPTIONS, livingAreaSqft: 0 })).toEqual({ value: null, low: null, high: null });
  });

  it("ignores similar homes with no floor area instead of dividing by zero", () => {
    const withBadComp = SAMPLE_COMPS.concat({ ...SAMPLE_COMPS[0], id: "x", sqft: 0 });

    expect(demoValueEstimate(DEFAULT_ASSUMPTIONS, withBadComp)).toEqual(demoValueEstimate(DEFAULT_ASSUMPTIONS));
  });
});

describe("demo geometry and layout helpers", () => {
  it("moves north for bearing 0 and east for bearing 90", () => {
    const north = offsetCoordinates(30, -97, 1, 0);
    const east = offsetCoordinates(30, -97, 1, 90);

    expect(north.latitude).toBeGreaterThan(30);
    expect(north.longitude).toBeCloseTo(-97, 5);
    expect(east.longitude).toBeGreaterThan(-97);
    expect(east.latitude).toBeCloseTo(30, 5);
  });

  it("returns the origin for zero distance", () => {
    expect(offsetCoordinates(30.25, -97.75, 0, 123)).toEqual({ latitude: 30.25, longitude: -97.75 });
  });

  it("places a point about the stated distance away", () => {
    const point = offsetCoordinates(30, -97, 0.5, 45);
    const milesNorth = (point.latitude - 30) * 69;
    const milesEast = (point.longitude + 97) * 69 * Math.cos((30 * Math.PI) / 180);

    expect(Math.sqrt(milesNorth * milesNorth + milesEast * milesEast)).toBeCloseTo(0.5, 2);
  });

  it("spreads bearings evenly and keeps them under 360", () => {
    const bearings = [0, 1, 2, 3, 4].map((i) => demoBearing(i, 5));

    expect(bearings[1] - bearings[0]).toBe(72);
    bearings.forEach((b) => expect(b).toBeLessThan(360));
    expect(demoBearing(0, 0)).toBeLessThan(360);
  });

  it("gives larger homes more bedrooms and bathrooms", () => {
    expect(demoLayoutForSqft(1700)).toEqual({ bedrooms: 3, bathrooms: 2 });
    expect(demoLayoutForSqft(1920)).toEqual({ bedrooms: 4, bathrooms: 2.5 });
    expect(demoLayoutForSqft(2010)).toEqual({ bedrooms: 4, bathrooms: 3 });
  });

  it("reads inventory from days on market on the published thresholds", () => {
    expect(demoInventoryLevel(18)).toBe("low");
    expect(demoInventoryLevel(45)).toBe("medium");
    expect(demoInventoryLevel(75)).toBe("high");
    expect(demoInventoryLevel(null)).toBeNull();
  });
});
