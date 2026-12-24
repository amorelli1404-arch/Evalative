import { describe, expect, it } from "vitest";
import { annualisedPercent, compoundIndex, median, monthsBetween, percentChange, roundDecimals, roundTo } from "./demoMath";
import { netPresentValue, solveIrrPercent } from "./irr";

describe("demoMath", () => {
  it("rounds to a step and leaves the value alone for a non-positive step", () => {
    expect(roundTo(2412, 25)).toBe(2400);
    expect(roundTo(2413, 25)).toBe(2425);
    expect(roundTo(7.3, 0)).toBe(7.3);
  });

  it("rounds to decimal places", () => {
    expect(roundDecimals(1.23456, 2)).toBe(1.23);
  });

  it("takes the middle value of odd and even lists without mutating them", () => {
    const values = [31, 9, 18, 14, 22];

    expect(median(values)).toBe(18);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(values).toEqual([31, 9, 18, 14, 22]);
  });

  it("returns null for the middle value of an empty list", () => {
    expect(median([])).toBeNull();
  });

  it("computes a percentage change and refuses a non-positive base", () => {
    expect(percentChange(100, 104)).toBeCloseTo(4, 10);
    expect(percentChange(0, 104)).toBeNull();
  });

  it("computes compound annual growth and refuses invalid inputs", () => {
    expect(annualisedPercent(100, 121, 2)).toBeCloseTo(10, 8);
    expect(annualisedPercent(100, 121, 0)).toBeNull();
    expect(annualisedPercent(0, 121, 2)).toBeNull();
  });

  it("measures months between dates and returns 0 for reversed or invalid dates", () => {
    expect(monthsBetween("2026-06-01", "2026-12-01")).toBeCloseTo(6, 0);
    expect(monthsBetween("2026-12-01", "2026-06-01")).toBe(0);
    expect(monthsBetween("not a date", "2026-06-01")).toBe(0);
  });

  it("compounds an index from period changes", () => {
    expect(compoundIndex(100, [10, 10])).toEqual([100, 110, 121]);
    expect(compoundIndex(100, [])).toEqual([100]);
  });
});

describe("solveIrrPercent", () => {
  it("finds the rate that brings net present value to zero", () => {
    const cashFlows = [-1000, 100, 100, 1100];

    const irr = solveIrrPercent(cashFlows);

    expect(irr).toBeCloseTo(10, 1);
    expect(netPresentValue(cashFlows, (irr as number) / 100)).toBeCloseTo(0, 0);
  });

  it("returns a negative rate when the money put in is not fully recovered", () => {
    expect(solveIrrPercent([-1000, 100, 100, 600]) as number).toBeLessThan(0);
  });

  it("returns null when the cash flows never change sign", () => {
    expect(solveIrrPercent([-1000, -50, -50])).toBeNull();
    expect(solveIrrPercent([1000, 50, 50])).toBeNull();
  });

  it("returns null for a series too short to have a rate", () => {
    expect(solveIrrPercent([-1000])).toBeNull();
    expect(solveIrrPercent([])).toBeNull();
  });
});
