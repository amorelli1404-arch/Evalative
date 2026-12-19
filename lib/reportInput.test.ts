import { describe, expect, test } from "vitest";
import type { ComparableSale } from "./api/client";
import { DEFAULT_ASSUMPTIONS, type CompProperty } from "./premiumTypes";
import { STANDARD_STRESS_NOTE, reportComparables, reportScenarios } from "./reportInput";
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

  test("falls back to two labelled stress tests, both worse than the current model", () => {
    const { columns, note } = reportScenarios(DEFAULT_ASSUMPTIONS, []);
    const [current, rateUp, rentDown] = columns.map((c) => c.outcome.monthlyCashFlow);

    expect(note).toBe(STANDARD_STRESS_NOTE);
    expect(rateUp).toBeLessThan(current);
    expect(rentDown).toBeCloseTo(current - DEFAULT_ASSUMPTIONS.monthlyRent * 0.1, 0);
  });
});
