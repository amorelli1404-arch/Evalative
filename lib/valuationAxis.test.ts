import { describe, expect, it } from "vitest";
import { axisTicks, tickLabel, evidenceCloseUp } from "./valuationAxis";
import { buildValuationSpectrum, type ValuationSpectrumInput } from "./workspaceAnalytics";

const near: ValuationSpectrumInput = { askingPrice: 425000, estimatedValue: 432000, rangeLow: 410000, rangeHigh: 455000, compLow: 398000, compHigh: 470000 };
const closeUpOf = (input: ValuationSpectrumInput) => evidenceCloseUp(input, buildValuationSpectrum(input));

describe("axisTicks", () => {
  it("returns round values inside the axis, in order", () => {
    const ticks = axisTicks(390000, 480000);
    expect(ticks.length).toBeGreaterThan(1);
    ticks.forEach((tick) => {
      expect(tick.value % 5000).toBe(0);
      expect(tick.pct).toBeGreaterThanOrEqual(4);
      expect(tick.pct).toBeLessThanOrEqual(96);
    });
  });

  it("returns nothing for an axis without a width", () => {
    expect(axisTicks(100, 100)).toEqual([]);
    expect(axisTicks(Number.NaN, 100)).toEqual([]);
  });
});

describe("evidenceCloseUp", () => {
  it("is not needed while the asking price is near the estimate", () => {
    expect(closeUpOf(near)).toBeNull();
  });

  it("spreads the evidence out when the asking price is several times the estimate", () => {
    const closeUp = closeUpOf({ ...near, askingPrice: 2400000 });
    expect(closeUp).not.toBeNull();
    expect(closeUp!.compHighPct! - closeUp!.compLowPct!).toBeGreaterThan(80);
    expect(closeUp!.estimatePct!).toBeGreaterThan(closeUp!.rangeLowPct!);
    expect(closeUp!.estimatePct!).toBeLessThan(closeUp!.rangeHighPct!);
  });

  it("works the same when the asking price is far below", () => {
    expect(closeUpOf({ ...near, estimatedValue: 5000000, rangeLow: 4950000, rangeHigh: 5050000, compLow: null, compHigh: null })).not.toBeNull();
  });

  it("has nothing to show without an estimate or without a range around it", () => {
    expect(closeUpOf({ ...near, askingPrice: 2400000, estimatedValue: null })).toBeNull();
    expect(closeUpOf({ askingPrice: 2400000, estimatedValue: 432000, rangeLow: null, rangeHigh: null, compLow: null, compHigh: null })).toBeNull();
  });

  it("leaves missing marks missing", () => {
    const closeUp = closeUpOf({ ...near, askingPrice: 2400000, rangeLow: null, rangeHigh: null });
    expect(closeUp?.rangeLowPct).toBeNull();
    expect(closeUp?.compLowPct).not.toBeNull();
  });
});

it("tick labels carry only the decimals their step needs, the same for the whole axis", () => {
  expect([2_500_000, 5_000_000, 12_500_000].map((value) => tickLabel(value, 2_500_000))).toEqual(["$2.5m", "$5.0m", "$12.5m"]);
  expect(tickLabel(10_000_000, 5_000_000)).toBe("$10m");
  expect([425_000, 430_000].map((value) => tickLabel(value, 5_000))).toEqual(["$425k", "$430k"]);
  expect([391_000, 391_500].map((value) => tickLabel(value, 500))).toEqual(["$391.0k", "$391.5k"]);
  expect([1_175_000, 1_200_000].map((value) => tickLabel(value, 25_000))).toEqual(["$1.175m", "$1.200m"]);
  expect(tickLabel(0, 100_000)).toBe("$0");
});

it("neighboring ticks never share a label", () => {
  const axes: [number, number][] = [[390_800, 392_900], [999_000, 1_004_000], [86_000, 460_000], [0, 13_000_000]];
  axes.forEach(([min, max]) => {
    const labels = axisTicks(min, max).map((tick) => tick.label);
    expect(labels.length).toBeGreaterThan(0);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
