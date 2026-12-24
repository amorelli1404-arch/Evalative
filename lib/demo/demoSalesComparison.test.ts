import { describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS } from "../premiumTypes";
import { reconciliationShares, SALES_COMPARISON_RULES, timeAdjustmentLabel, weightShares } from "../salesComparison";
import { buildDemoComparables } from "./demoMarketData";
import { buildDemoSalesComparison } from "./demoSalesComparison";
import { DEMO_AS_OF_DATE, DEMO_AVM_CONFIDENCE, DEMO_SUBJECT, demoValueEstimate } from "./demoSubject";

describe("buildDemoSalesComparison", () => {
  const subject = { livingAreaSqft: DEFAULT_ASSUMPTIONS.livingAreaSqft, bedrooms: DEMO_SUBJECT.bedrooms, bathrooms: DEMO_SUBJECT.bathrooms };
  const comparables = buildDemoComparables();
  const avmValue = demoValueEstimate(DEFAULT_ASSUMPTIONS).value;
  const input = { subject, comparables, avmValue, avmConfidence: DEMO_AVM_CONFIDENCE, annualPriceGrowthPercent: 4, asOfDate: DEMO_AS_OF_DATE };
  const grid = buildDemoSalesComparison(input);
  const byAsking = (price: number) => grid.comparables.filter((c) => c.asking_price === price)[0];

  it("makes each adjusted price the asking price plus its four adjustments", () => {
    grid.comparables.forEach((c) => {
      const sum = c.asking_price + c.time_adjustment + c.living_area_adjustment + c.bedroom_adjustment + c.bathroom_adjustment;
      expect(Math.abs(c.adjusted_price - sum)).toBeLessThanOrEqual(1);
    });
  });

  it("makes no living-area adjustment inside the tolerance", () => {
    expect(SALES_COMPARISON_RULES.glaToleranceSqft).toBe(100);
    expect(byAsking(418000).living_area_adjustment).toBe(0);
    expect(byAsking(437000).living_area_adjustment).toBe(0);
  });

  it("adjusts a smaller similar home up and a larger one down for living area", () => {
    expect(byAsking(392000).living_area_adjustment).toBeGreaterThan(0);
    expect(byAsking(451000).living_area_adjustment).toBeLessThan(0);
  });

  it("adjusts older listings upwards for time in a rising market", () => {
    grid.comparables.forEach((c) => expect(c.time_adjustment).toBeGreaterThan(0));
  });

  it("makes no time adjustment when prices are flat or the listing has no date", () => {
    const flat = buildDemoSalesComparison({ ...input, annualPriceGrowthPercent: 0 });
    const undated = buildDemoSalesComparison({ ...input, comparables: comparables.map((c) => ({ ...c, listed_date: null })) });

    flat.comparables.forEach((c) => expect(c.time_adjustment).toBe(0));
    undated.comparables.forEach((c) => expect(c.time_adjustment).toBe(0));
  });

  it("makes no room adjustment when a similar home's room counts are unknown", () => {
    const unknown = buildDemoSalesComparison({ ...input, comparables: comparables.map((c) => ({ ...c, bedrooms: null, bathrooms: null })) });

    unknown.comparables.forEach((c) => {
      expect(c.bedroom_adjustment).toBe(0);
      expect(c.bathroom_adjustment).toBe(0);
    });
  });

  it("keeps the sample homes within the adjustment guidelines", () => {
    grid.comparables.forEach((c) => {
      expect(c.within_adjustment_guidelines).toBe(true);
      expect(Math.abs(c.net_adjustment_pct)).toBeLessThanOrEqual(SALES_COMPARISON_RULES.netAdjustmentLimitPercent);
      expect(c.gross_adjustment_pct).toBeLessThanOrEqual(SALES_COMPARISON_RULES.grossAdjustmentLimitPercent);
    });
  });

  it("halves the weight of a similar home that breaks the guidelines", () => {
    const tiny = { ...comparables[0], square_footage: 600, bedrooms: 1, bathrooms: 1, correlation: 0.5 };

    const result = buildDemoSalesComparison({ ...input, comparables: [tiny] });

    expect(result.comparables[0].within_adjustment_guidelines).toBe(false);
    expect(result.comparables[0].weight).toBeCloseTo((0.5 / (1 + (tiny.distance_miles as number))) * 0.5, 4);
  });

  it("puts the indicated value inside its own range and near the demo valuation", () => {
    expect(grid.indicated_value as number).toBeGreaterThanOrEqual(grid.indicated_value_low as number);
    expect(grid.indicated_value as number).toBeLessThanOrEqual(grid.indicated_value_high as number);
    expect(Math.abs((grid.indicated_value as number) - (avmValue as number)) / (avmValue as number)).toBeLessThan(0.1);
  });

  it("reconciles with the backend's rule: half, scaled by coverage and AVM confidence", () => {
    const expectedShare = 0.5 * 1 * (1 - DEMO_AVM_CONFIDENCE / 2);

    expect(grid.comp_weight_in_reconciliation).toBeCloseTo(expectedShare, 3);
    expect(Math.abs((grid.reconciled_value as number) - ((avmValue as number) * (1 - expectedShare) + (grid.indicated_value as number) * expectedShare))).toBeLessThanOrEqual(1);
  });

  it("gives the similar homes less say when there are fewer than three of them", () => {
    const one = buildDemoSalesComparison({ ...input, comparables: comparables.slice(0, 1) });

    expect(one.comp_weight_in_reconciliation).toBeCloseTo(grid.comp_weight_in_reconciliation / 3, 3);
  });

  it("relies on the similar homes alone when there is no computer estimate", () => {
    const result = buildDemoSalesComparison({ ...input, avmValue: null, avmConfidence: null });

    expect(result.comp_weight_in_reconciliation).toBe(1);
    expect(result.reconciled_value).toBe(result.indicated_value);
  });

  it("returns an empty grid that falls back to the valuation when nothing is priced", () => {
    const unpriced = comparables.map((c) => ({ ...c, listing_price: null }));

    const result = buildDemoSalesComparison({ ...input, comparables: unpriced });

    expect(result.comparables).toEqual([]);
    expect(result.indicated_value).toBeNull();
    expect(result.reconciled_value).toBe(avmValue);
    expect(result.comp_weight_in_reconciliation).toBe(0);
  });

  it("shows at most the published number of similar homes", () => {
    const many = comparables.concat(comparables).concat(comparables);

    expect(buildDemoSalesComparison({ ...input, comparables: many }).comparables.length).toBe(SALES_COMPARISON_RULES.maxCompsInGrid);
  });

  it("works with the existing presentation helpers and names a demo index, not a real one", () => {
    const shares = weightShares(grid.comparables);
    const split = reconciliationShares(grid);

    expect(shares.reduce((sum, s) => sum + s, 0)).toBeCloseTo(100, 0);
    expect(split.compsPercent + split.avmPercent).toBeCloseTo(100, 5);
    expect(timeAdjustmentLabel(grid.time_adjustment_source)).toMatch(/demo price index/);
  });

  it("does not mutate the similar homes it is given", () => {
    const before = JSON.stringify(comparables);

    buildDemoSalesComparison(input);

    expect(JSON.stringify(comparables)).toBe(before);
  });
});
