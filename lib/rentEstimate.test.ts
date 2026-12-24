import { describe, expect, test } from "vitest";
import { applyLiveFigures, assumptionsForProperty, readLiveFigures, writeLiveFigures } from "./assumptionStorage";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import { latestRentEstimate } from "./rentEstimate";
import { classifyAssumptions } from "./scenarioCompare";
import { listVerdictAssumptions } from "./verdictSensitivity";

describe("latestRentEstimate", () => {
  test("is the newest estimate in whole dollars, whatever the order they came in", () => {
    const points = [
      { recorded_at: "2026-11-05", monthly_rent: 2580 },
      { recorded_at: "2026-12-24", monthly_rent: 2650.4 },
      { recorded_at: "2026-12-05", monthly_rent: 2610 },
    ];

    expect(latestRentEstimate({ points })).toEqual({ value: 2650, asOf: "2026-12-24" });
  });

  test("is nothing when nothing was estimated", () => {
    expect(latestRentEstimate(undefined)).toBeNull();
    expect(latestRentEstimate({ points: [] })).toBeNull();
    expect(latestRentEstimate({ points: [{ recorded_at: "2026-12-24", monthly_rent: 0 }] })).toBeNull();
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
