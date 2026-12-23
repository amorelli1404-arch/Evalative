import { describe, expect, it } from "vitest";
import { MarketIntelligenceSchema } from "../api/client";
import { DEFAULT_ASSUMPTIONS } from "../premiumTypes";
import { summarizeRentalComps } from "../rentalAnalytics";
import { buildDemoMarketIntelligence } from "./demoMarketIntelligence";
import { buildDemoMetroTrend } from "./demoPriceIndex";
import { DEMO_SUBJECT, demoMonthlyRent } from "./demoSubject";
import { attributionStrings, unlabelledProviderMentions } from "./testSupport";

describe("buildDemoMarketIntelligence", () => {
  const intelligence = buildDemoMarketIntelligence(DEFAULT_ASSUMPTIONS);

  it("parses with the real market-intelligence schema and survives the parse unchanged", () => {
    const parsed = MarketIntelligenceSchema.safeParse(intelligence);

    expect(parsed.success, parsed.success ? "" : parsed.error.message).toBe(true);
    expect(parsed.success && parsed.data).toEqual(intelligence);
  });

  it("fills every rental comparable field the rent evidence and the map read", () => {
    expect(intelligence.rental_comparables.length).toBeGreaterThanOrEqual(5);
    intelligence.rental_comparables.forEach((comp) => {
      expect(comp.formatted_address.indexOf("Sample data")).toBe(0);
      expect(comp.listing_rent as number).toBeGreaterThan(0);
      expect(comp.square_footage as number).toBeGreaterThan(0);
      expect(typeof comp.bedrooms).toBe("number");
      expect(typeof comp.bathrooms).toBe("number");
      expect(typeof comp.distance_miles).toBe("number");
      expect(typeof comp.correlation).toBe("number");
      expect(typeof comp.latitude).toBe("number");
      expect(typeof comp.longitude).toBe("number");
    });
  });

  it("implies a rent for the subject within 2% of the demo rent estimate", () => {
    const summary = summarizeRentalComps(intelligence.rental_comparables, DEFAULT_ASSUMPTIONS.livingAreaSqft);
    const demoRent = demoMonthlyRent(DEFAULT_ASSUMPTIONS);

    expect(summary).not.toBeNull();
    expect(Math.abs((summary?.impliedRent ?? 0) - demoRent) / demoRent).toBeLessThan(0.02);
  });

  it("sizes rents from the living area, not from the user's rent assumption", () => {
    const smaller = buildDemoMarketIntelligence({ ...DEFAULT_ASSUMPTIONS, livingAreaSqft: 950 });
    const otherRent = buildDemoMarketIntelligence({ ...DEFAULT_ASSUMPTIONS, monthlyRent: 9000 });

    expect(smaller.rental_comparables[0].listing_rent as number).toBeLessThan(intelligence.rental_comparables[0].listing_rent as number);
    expect(otherRent).toEqual(intelligence);
  });

  it("carries a price trend with enough quarterly history, in date order, for the subject's state", () => {
    const trend = intelligence.price_trend;

    expect(trend.state).toBe(DEMO_SUBJECT.state);
    expect(trend.has_sufficient_history).toBe(true);
    expect(trend.points.length).toBeGreaterThanOrEqual(8);
    trend.points.slice(1).forEach((point, i) => expect(point.quarter_end > trend.points[i].quarter_end).toBe(true));
  });

  it("uses the same index series as the valuation report's metro trend", () => {
    const metro = buildDemoMetroTrend();

    expect(intelligence.price_trend.points.map((p) => p.index_value)).toEqual(metro.points.map((p) => p.index_value));
  });

  it("ends the rent history on today's demo rent with at least four points in date order", () => {
    const points = intelligence.rental_trend.points;

    expect(intelligence.rental_trend.has_sufficient_history).toBe(true);
    expect(points.length).toBeGreaterThanOrEqual(4);
    expect(points[points.length - 1].monthly_rent).toBe(demoMonthlyRent(DEFAULT_ASSUMPTIONS));
    points.slice(1).forEach((point, i) => expect(point.recorded_at > points[i].recorded_at).toBe(true));
  });

  it("starts every source string with 'Sample data'", () => {
    const sources = attributionStrings(intelligence);

    expect(sources.length).toBeGreaterThan(0);
    sources.forEach((leaf) => expect(leaf.value.indexOf("Sample data"), leaf.path).toBe(0));
  });

  it("does not name a data provider without saying it is sample data", () => {
    expect(unlabelledProviderMentions(intelligence)).toEqual([]);
  });

  it("still parses for a zero living area", () => {
    const empty = buildDemoMarketIntelligence({ ...DEFAULT_ASSUMPTIONS, livingAreaSqft: 0 });

    expect(MarketIntelligenceSchema.safeParse(empty).success).toBe(true);
  });
});
