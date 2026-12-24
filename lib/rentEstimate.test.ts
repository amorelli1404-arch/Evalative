import { describe, expect, test } from "vitest";
import { applyLiveFigures, assumptionsForProperty, readLiveFigures, writeLiveFigures } from "./assumptionStorage";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import { latestRentEstimate, rentToCheckAgainst } from "./rentEstimate";
import { classifyAssumptions } from "./scenarioCompare";
import { listVerdictAssumptions } from "./verdictSensitivity";

describe("latestRentEstimate", () => {
  test("is the newest estimate in whole dollars, whatever the order they came in", () => {
    const points = [
      { recorded_at: "2026-11-05", monthly_rent: 2580 },
      { recorded_at: "2026-12-24", monthly_rent: 2650.4 },
      { recorded_at: "2026-12-05", monthly_rent: 2610 },
    ];

    expect(latestRentEstimate({ points })).toEqual({ value: 2650, asOf: "2026-12-24", confidence: null });
  });

  test("is nothing when nothing was estimated", () => {
    expect(latestRentEstimate(undefined)).toBeNull();
    expect(latestRentEstimate({ points: [] })).toBeNull();
    expect(latestRentEstimate({ points: [{ recorded_at: "2026-12-24", monthly_rent: 0 }] })).toBeNull();
  });
});

describe("rentToCheckAgainst", () => {
  const own = { value: 2650, asOf: "2026-12-24", confidence: null };
  const metrics = { monthly_rent_used: 2640, rent_estimate_as_of: "2026-12-20", rent_estimate_confidence: 0.8 };

  test("is the estimate the measures used, with its date and confidence", () => {
    expect(rentToCheckAgainst(metrics, own)).toEqual({ value: 2640, asOf: "2026-12-20", confidence: 0.8 });
  });

  test("is the home's own estimate when the measures could not be worked out", () => {
    expect(rentToCheckAgainst(undefined, own)).toEqual(own);
    expect(rentToCheckAgainst({ ...metrics, monthly_rent_used: 0 }, own)).toEqual(own);
  });

  test("is nothing when there is neither", () => {
    expect(rentToCheckAgainst(undefined, null)).toBeNull();
  });
});

describe("the rent of a home looked up by its address", () => {
  const synced = { isSynced: true, marketValue: 512300, marketRatePercent: null, monthlyRent: 2650, livingAreaSqft: 1840 };

  test("takes the place of the sample home's rent", () => {
    expect(applyLiveFigures(DEFAULT_ASSUMPTIONS, { monthlyRent: 2650 }, null).monthlyRent).toBe(2650);
  });

  test("never takes the place of a rent the reader typed", () => {
    const typed = { ...DEFAULT_ASSUMPTIONS, monthlyRent: 2900 };

    expect(applyLiveFigures(typed, { monthlyRent: 2650 }, null).monthlyRent).toBe(2900);
    expect(applyLiveFigures(typed, { monthlyRent: 2700 }, { monthlyRent: 2650 }).monthlyRent).toBe(2900);
  });

  test("does not replace a typed rent that happens to be the starting one", () => {
    const typed = new Set(["monthlyRent"] as const);

    expect(applyLiveFigures(DEFAULT_ASSUMPTIONS, { homeValue: 512300, monthlyRent: 2650 }, null, typed)).toEqual({ ...DEFAULT_ASSUMPTIONS, homeValue: 512300 });
    // Once an estimate has gone in, a figure put back to it follows the next one again.
    expect(applyLiveFigures({ ...DEFAULT_ASSUMPTIONS, monthlyRent: 2650 }, { monthlyRent: 2700 }, { monthlyRent: 2650 }, typed).monthlyRent).toBe(2700);
  });

  test("is remembered with the home, so putting the figures back brings it back", () => {
    const kept = new Map<string, string>();
    const store = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };

    writeLiveFigures(store, "home", { homeValue: 512300, monthlyRent: 2650 });

    expect(readLiveFigures(store, "home")).toEqual({ homeValue: 512300, monthlyRent: 2650 });
    expect(assumptionsForProperty(store, "home").monthlyRent).toBe(DEFAULT_ASSUMPTIONS.monthlyRent);
  });

  test("is marked as live data until it is changed", () => {
    const figures = { ...DEFAULT_ASSUMPTIONS, homeValue: 512300, monthlyRent: 2650 };

    expect(classifyAssumptions(figures, synced).monthlyRent).toBe("market data");
    expect(classifyAssumptions({ ...figures, monthlyRent: 2700 }, synced).monthlyRent).toBe("your assumption");
    expect(listVerdictAssumptions(figures, { monthlyRent: 2650 }).find((row) => row.key === "monthlyRent")?.origin).toBe("live");
  });
});
