import { describe, expect, it } from "vitest";
import { ValuationReportSchema } from "../api/client";
import { DEFAULT_ASSUMPTIONS } from "../premiumTypes";
import { describeFloodZone, describeMarketConditions, describeMarketSignal, summarizeRateHistory } from "../publicMarketData";
import { SAMPLE_COMPS } from "../sampleData";
import { buildDemoMarketData } from "./demoMarketData";
import { buildDemoMetroTrend, buildDemoNeighbourhoodTrend } from "./demoPriceIndex";
import { buildDemoConstructionCosts, buildDemoMortgageRates, buildDemoRateSnapshot } from "./demoRates";
import { buildDemoMarketConditions, buildDemoNeighbourhood, buildDemoValuationReport, classifyDemoMarket } from "./demoValuationReport";
import { DEMO_SUBJECT, demoValueEstimate } from "./demoSubject";
import { attributionStrings, unlabelledProviderMentions } from "./testSupport";

describe("buildDemoValuationReport", () => {
  const report = buildDemoValuationReport(DEFAULT_ASSUMPTIONS);

  it("parses with the real valuation-report schema and survives the parse unchanged", () => {
    const parsed = ValuationReportSchema.safeParse(report);

    expect(parsed.success, parsed.success ? "" : parsed.error.message).toBe(true);
    expect(parsed.success && parsed.data).toEqual(report);
  });

  it("starts every attribution string with 'Sample data'", () => {
    const attributions = attributionStrings(report);

    expect(attributions.length).toBe(5);
    attributions.forEach((leaf) => expect(leaf.value.indexOf("Sample data"), leaf.path).toBe(0));
  });

  it("does not name a data provider without saying it is sample data", () => {
    expect(unlabelledProviderMentions(report)).toEqual([]);
  });

  it("populates every section the captured fixture left empty", () => {
    expect(report.neighborhood).not.toBeNull();
    expect(report.market_conditions).not.toBeNull();
    expect(report.construction_costs).not.toBeNull();
    expect(report.mortgage_rates).not.toBeNull();
    expect(report.flood.zone).not.toBeNull();
    expect(report.sales_comparison.comparables.length).toBe(SAMPLE_COMPS.length);
  });

  it("names a demo metro and no real census or county identifiers", () => {
    expect(report.location.metro_name).toBe(DEMO_SUBJECT.metroName);
    expect(report.location.census_tract_geoid).toBeNull();
    expect(report.location.county_fips).toBeNull();
  });

  it("gives a flood lookup the existing reader turns into a definite, low-risk reading", () => {
    const reading = describeFloodZone(report.flood);

    expect(reading.tone).toBe("positive");
    expect(report.flood.in_special_flood_hazard_area).toBe(false);
  });

  it("agrees with the demo market data on the valuation and the comparables", () => {
    const marketData = buildDemoMarketData(DEFAULT_ASSUMPTIONS);

    expect(report.sales_comparison.avm_value).toBe(marketData.current_avm_value);
    expect(report.sales_comparison.comparables.map((c) => c.address).sort()).toEqual(
      marketData.comparables.map((c) => c.formatted_address).sort(),
    );
    expect(report.mortgage_rates?.current_rate_percent).toBe(marketData.mortgage_rate.current_rate_percent);
  });

  it("is deterministic and returns a fresh object each call", () => {
    const again = buildDemoValuationReport(DEFAULT_ASSUMPTIONS);

    expect(again).toEqual(report);
    expect(again).not.toBe(report);
    expect(again.mortgage_rates?.points).not.toBe(report.mortgage_rates?.points);
  });

  it("still parses, with an empty sales grid, when there are no comparables", () => {
    const empty = buildDemoValuationReport(DEFAULT_ASSUMPTIONS, []);

    expect(ValuationReportSchema.safeParse(empty).success).toBe(true);
    expect(empty.sales_comparison.comparables).toEqual([]);
    expect(empty.sales_comparison.indicated_value).toBeNull();
    expect(empty.sales_comparison.avm_value).toBeNull();
    expect(empty.market_conditions?.median_listing_price).toBeNull();
    expect(empty.neighborhood?.estimated_annual_property_tax).toBeNull();
  });
});

describe("demo price trends", () => {
  it("gives the metro series five years of quarterly history with both summary figures", () => {
    const metro = buildDemoMetroTrend();

    expect(metro.geography).toBe("metro");
    expect(metro.points).toHaveLength(21);
    expect(metro.yoy_change_pct as number).toBeGreaterThan(0);
    expect(metro.annualized_5yr_pct as number).toBeGreaterThan(0);
  });

  it("derives the year-on-year change from the points themselves", () => {
    const metro = buildDemoMetroTrend();
    const last = metro.points[metro.points.length - 1].index_value;
    const yearAgo = metro.points[metro.points.length - 5].index_value;

    expect(metro.yoy_change_pct).toBeCloseTo(((last - yearAgo) / yearAgo) * 100, 2);
  });

  it("gives the neighborhood series annual points and both summary figures", () => {
    const tract = buildDemoNeighbourhoodTrend();

    expect(tract.geography).toBe("tract");
    expect(tract.points).toHaveLength(7);
    expect(tract.yoy_change_pct).not.toBeNull();
    expect(tract.annualized_5yr_pct).not.toBeNull();
  });
});

describe("demo market conditions", () => {
  const market = buildDemoMarketConditions();

  it("takes its medians from the sample comparables", () => {
    expect(market.median_listing_price).toBe(418000);
    expect(market.median_days_on_market).toBe(18);
    expect(market.median_listing_price_per_sqft).toBe(228);
  });

  it("uses a ZIP code that is not real and reports no low-sample warning", () => {
    expect(market.zip_code).toBe(DEMO_SUBJECT.zipCode);
    expect(market.low_sample_warning).toBe(false);
  });

  it("labels the market with codes the existing describers know", () => {
    expect(market.conditions_label).toBe("seller_favored");
    expect(describeMarketConditions(market.conditions_label as string)).toBe("A market that favors sellers");
    market.conditions_signals.forEach((signal) => expect(describeMarketSignal(signal)).toMatch(/: /));
  });

  it("ends its history on the as-of month with the headline figures", () => {
    const last = market.history[market.history.length - 1];

    expect(market.history.length).toBeGreaterThanOrEqual(6);
    expect(last.month).toBe(market.as_of_month);
    expect(last.median_listing_price).toBe(market.median_listing_price);
    expect(last.active_listing_count).toBe(market.active_listing_count);
  });

  it("classifies a slow market with many price cuts as buyer favored", () => {
    expect(classifyDemoMarket(90, 0.4, 0.1)).toEqual({
      label: "buyer_favored",
      signals: ["homes_sitting_longer", "many_price_cuts", "weak_pending_demand"],
    });
  });

  it("classifies a market with no signal either way as balanced", () => {
    expect(classifyDemoMarket(45, 0.2, 0.3)).toEqual({ label: "balanced", signals: [] });
    expect(classifyDemoMarket(null, 0.2, 0.3).label).toBe("balanced");
  });
});

describe("demo neighborhood", () => {
  const stats = buildDemoNeighbourhood(DEFAULT_ASSUMPTIONS);

  it("uses the sample property's property-tax assumption as the effective rate", () => {
    expect(stats.effective_tax_rate_pct).toBe(DEFAULT_ASSUMPTIONS.annualPropertyTaxPercent);
  });

  it("estimates the tax bill by applying that rate to the demo valuation", () => {
    const value = demoValueEstimate(DEFAULT_ASSUMPTIONS).value as number;

    expect(Math.abs((stats.estimated_annual_property_tax as number) - value * 0.011)).toBeLessThanOrEqual(5);
  });

  it("keeps the median taxes consistent with the median home value and the rate", () => {
    expect(Math.abs((stats.median_real_estate_taxes as number) - (stats.median_home_value as number) * 0.011)).toBeLessThanOrEqual(5);
  });

  it("states the owner-occupied share as a fraction, as the UI expects", () => {
    expect(stats.owner_occupied_share as number).toBeGreaterThan(0);
    expect(stats.owner_occupied_share as number).toBeLessThan(1);
  });
});

describe("demo national series", () => {
  it("reuses the 52 captured weekly mortgage rates as numbers, oldest first", () => {
    const rates = buildDemoMortgageRates();

    expect(rates.points).toHaveLength(52);
    rates.points.forEach((point) => expect(typeof point.rate_percent).toBe("number"));
    expect(rates.points[rates.points.length - 1].rate_percent).toBe(rates.current_rate_percent);
  });

  it("gives a rate snapshot that agrees with the existing rate-history summary", () => {
    const summary = summarizeRateHistory(buildDemoMortgageRates().points);
    const snapshot = buildDemoRateSnapshot();

    expect(snapshot.current_rate_percent).toBe(summary?.currentRatePercent);
    expect(snapshot.current_as_of).toBe(summary?.latestWeek);
    expect(snapshot.change_30_days_percent as number).toBeCloseTo(summary?.change4wPctPoints as number, 3);
  });

  it("reuses the captured construction cost multiplier as a number", () => {
    const costs = buildDemoConstructionCosts();

    expect(typeof costs.cost_multiplier_vs_2024).toBe("number");
    expect(costs.cost_multiplier_vs_2024).toBeGreaterThan(1);
  });

  it("says both series are a capture and not live", () => {
    expect(buildDemoMortgageRates().attribution).toMatch(/^Sample data.*not live/);
    expect(buildDemoConstructionCosts().attribution).toMatch(/^Sample data.*not live/);
  });
});
