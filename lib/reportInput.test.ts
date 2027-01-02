import { describe, expect, test } from "vitest";
import type { ComparableSale, MarketConditions, RentalComparable } from "./api/client";
import { DEFAULT_ASSUMPTIONS, type CompProperty } from "./premiumTypes";
import { STANDARD_STRESS_NOTE, reportComparables, reportMarket, reportRental, reportScenarios, reportSources, rentGapPercent } from "./reportInput";
import { computeScenarioOutcome } from "./scenarioCompare";

const LISTING: ComparableSale = {
  formatted_address: "1 A St",
  listing_price: 418000,
  distance_miles: null,
  square_footage: 1850,
  bedrooms: 3,
  bathrooms: 2,
  days_on_market: null,
  listed_date: null,
  correlation: null,
  latitude: null,
  longitude: null,
};
const COMP: CompProperty = { id: "real-0", addressLabel: "1 A St", salePrice: 418000, sqft: 1850, daysOnMarket: 0, distanceMiles: 0, saleDate: "", included: false };
const CONTEXT = { subject: { sqft: 1900, bedrooms: 3, bathrooms: 2 }, today: new Date(2026, 11, 19) };

describe("reportComparables", () => {
  test("keeps an unreported distance and age as missing rather than zero", () => {
    const [row] = reportComparables([LISTING], [COMP], false, CONTEXT);

    expect(row.distanceMiles).toBeNull();
    expect(row.daysOnMarket).toBeNull();
    expect(row.relevance).toContain("Not reported");
  });

  test("carries the reader's choice to leave a listing out, even when another listing comes first", () => {
    const unpriced = { ...LISTING, formatted_address: "0 Z St", listing_price: null };
    const rows = reportComparables([unpriced, LISTING], [COMP], false, CONTEXT);

    expect(rows.map((r) => r.included)).toEqual([null, false]);
  });

  test("a ticked listing with no size is reported as not used in the estimate", () => {
    const [row] = reportComparables([{ ...LISTING, square_footage: 0 }], [{ ...COMP, sqft: 0, included: true }], false, CONTEXT);

    expect(row.included).toBe(false);
    expect(row.sqft).toBeNull();
  });

  test("matches relabelled demo listings by position", () => {
    const rows = reportComparables([{ ...LISTING, formatted_address: "Demo listing 1" }], [{ ...COMP, included: true }], true, CONTEXT);

    expect(rows[0].included).toBe(true);
  });
});

describe("reportScenarios", () => {
  test("puts the current model first, then each saved scenario", () => {
    const bigger = { ...DEFAULT_ASSUMPTIONS, downPaymentPercent: 30 };
    const { columns, note } = reportScenarios(DEFAULT_ASSUMPTIONS, [{ id: "scenario-1", name: "Bigger deposit", assumptions: bigger }]);

    expect(columns.map((c) => c.name)).toEqual(["Current model", "Bigger deposit"]);
    expect(columns[1].outcome).toEqual(computeScenarioOutcome(bigger));
    expect(note).toBeNull();
  });

  test("falls back to two labelled what-if tests, both worse than the current model", () => {
    const { columns, note } = reportScenarios(DEFAULT_ASSUMPTIONS, []);
    const [current, rateUp, rentDown] = columns.map((c) => c.outcome.monthlyCashFlow);

    expect(note).toBe(STANDARD_STRESS_NOTE);
    expect(rateUp).toBeLessThan(current);
    expect(rentDown).toBeCloseTo(current - DEFAULT_ASSUMPTIONS.monthlyRent * 0.1, 0);
  });
});

const ESTIMATE = { value: 2300, asOf: "2026-12-02", confidence: 0.8 };
const rental = (rent: number | null): RentalComparable => ({
  formatted_address: "9 Z St",
  listing_rent: rent,
  distance_miles: null,
  square_footage: null,
  bedrooms: null,
  bathrooms: null,
  days_on_market: null,
  listed_date: null,
  correlation: null,
  latitude: null,
  longitude: null,
});

describe("rentGapPercent", () => {
  test("gives the rent used against the estimate as a signed percentage", () => {
    expect(rentGapPercent(2415, 2300)).toBeCloseTo(5, 6);
    expect(rentGapPercent(2070, 2300)).toBeCloseTo(-10, 6);
  });

  test("gives nothing when there is no usable estimate", () => {
    expect(rentGapPercent(2400, 0)).toBeNull();
    expect(rentGapPercent(2400, Number.NaN)).toBeNull();
  });
});

describe("reportRental", () => {
  test("carries the live estimate and the range of advertised rents, skipping similar homes with no rent", () => {
    const result = reportRental(2415, ESTIMATE, [rental(2100), rental(null), rental(2650)]);

    expect(result.rentEstimate?.monthlyRent).toBe(2300);
    expect(result.rentEstimate?.asOf).toBe("2026-12-02");
    expect(result.rentEstimate?.rentUsedGapPercent).toBeCloseTo(5, 6);
    expect(result.comparables).toEqual({ count: 2, lowRent: 2100, highRent: 2650 });
  });

  test("reports no estimate and no similar homes when neither is live, never a zero", () => {
    expect(reportRental(2400, null, undefined)).toEqual({ rentEstimate: null, comparables: null });
    expect(reportRental(2400, null, [rental(null)])).toEqual({ rentEstimate: null, comparables: null });
  });
});

describe("reportMarket", () => {
  test("is null when the valuation report has no market conditions", () => {
    expect(reportMarket(null)).toBeNull();
    expect(reportMarket(undefined)).toBeNull();
  });

  test("keeps unreported figures as null", () => {
    const conditions = {
      zip_code: "78704",
      as_of_month: "2026-11-01",
      median_listing_price: 612000,
      median_listing_price_yoy_pct: null,
      active_listing_count: null,
      active_listing_count_yoy_pct: null,
      median_days_on_market: 41,
      median_days_on_market_yoy_pct: -8,
      low_sample_warning: true,
      attribution: "Realtor.com residential listings data.",
    } as MarketConditions;

    const market = reportMarket(conditions);

    expect(market).toEqual({
      zipCode: "78704",
      asOfMonth: "2026-11-01",
      medianListingPrice: 612000,
      medianListingPriceYoyPct: null,
      activeListingCount: null,
      activeListingCountYoyPct: null,
      medianDaysOnMarket: 41,
      medianDaysOnMarketYoyPct: -8,
      isLowSample: true,
      attribution: "Realtor.com residential listings data.",
    });
  });
});

describe("reportSources", () => {
  test("lists only the sources that returned something, each with its date", () => {
    const sources = reportSources({
      valuation: { value: 440000, asOf: "2026-12-01" },
      comparableCount: 4,
      comparablesAsOf: "2026-12-05T09:00:00Z",
      mortgageRate: { ratePercent: null, asOf: "2026-12-17", attribution: null },
      rentEstimate: null,
      market: { asOfMonth: "2026-11-01", attribution: "Realtor.com residential listings data." },
    });

    expect(sources).toEqual([
      { id: "valuation", provider: "RentCast", asOf: "2026-12-01" },
      { id: "comparables", provider: "RentCast", asOf: "2026-12-05T09:00:00Z" },
      { id: "market", provider: "Realtor.com residential listings data.", asOf: "2026-11-01" },
    ]);
  });

  test("lists nothing when nothing is live", () => {
    expect(reportSources({ valuation: null, comparableCount: 0, mortgageRate: null, rentEstimate: null, market: null })).toEqual([]);
  });

  test("names no provider for a mortgage rate that came without one", () => {
    const [rate] = reportSources({ valuation: null, comparableCount: 0, mortgageRate: { ratePercent: 6.4, asOf: "2026-12-17", attribution: null }, rentEstimate: null, market: null });

    expect(rate).toEqual({ id: "mortgage_rate", provider: null, asOf: "2026-12-17" });
  });
});
