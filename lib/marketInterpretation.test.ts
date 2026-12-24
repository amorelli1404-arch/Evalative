/**
 * lib/marketInterpretation.test.ts
 *
 * The market read must only say what the evidence supports, and say
 * nothing when the evidence is missing.
 */

import { describe, expect, it } from "vitest";
import { interpretMarket, type MarketEvidence } from "./marketInterpretation";

const NONE: MarketEvidence = {
  medianDaysOnMarket: null,
  inventoryLevel: null,
  priceIndex: [],
  askingPrice: null,
  compMedianPricePerSqft: null,
  subjectSqft: null,
};

const quarters = (values: number[]) => values.map((v, i) => ({ date: `2025-0${i + 1}-01`, value: v }));

describe("interpretMarket", () => {
  it("says nothing when there is no evidence", () => {
    expect(interpretMarket(NONE)).toEqual([]);
  });

  it("reads low inventory with quick sales as a tight market", () => {
    const f = interpretMarket({ ...NONE, inventoryLevel: "low", medianDaysOnMarket: 18 });
    expect(f).toHaveLength(1);
    expect(f[0].key).toBe("supply");
    expect(f[0].tone).toBe("caution");
    expect(f[0].title).toMatch(/tight/i);
  });

  it("reads high inventory with slow sales as a market favoring buyers", () => {
    const f = interpretMarket({ ...NONE, inventoryLevel: "high", medianDaysOnMarket: 75 });
    expect(f[0].tone).toBe("positive");
    expect(f[0].title).toMatch(/buyers/i);
  });

  it("does not over-read mixed supply signals", () => {
    const f = interpretMarket({ ...NONE, inventoryLevel: "low", medianDaysOnMarket: 70 });
    expect(f[0].tone).toBe("neutral");
  });

  it("names the missing figure instead of claiming the two disagree", () => {
    const noDays = interpretMarket({ ...NONE, inventoryLevel: "low", medianDaysOnMarket: null });
    const noInventory = interpretMarket({ ...NONE, inventoryLevel: null, medianDaysOnMarket: 18 });
    expect(noDays[0].meaning).toMatch(/^Days on market was not reported/);
    expect(noInventory[0].meaning).toMatch(/^The number of homes for sale was not reported/);
  });

  it("measures the year-on-year change in the price index", () => {
    const f = interpretMarket({ ...NONE, priceIndex: quarters([100, 101, 102, 103, 105]) });
    expect(f[0].key).toBe("prices");
    expect(f[0].evidence).toMatch(/\+5\.0%/);
    expect(f[0].title).toMatch(/rising/i);
  });

  it("needs five quarters for a year-on-year read", () => {
    expect(interpretMarket({ ...NONE, priceIndex: quarters([100, 101, 102, 103]) })).toEqual([]);
  });

  it("flags an asking price well above recent similar homes", () => {
    const f = interpretMarket({ ...NONE, askingPrice: 500000, compMedianPricePerSqft: 200, subjectSqft: 2000 });
    expect(f[0].key).toBe("pricing");
    expect(f[0].tone).toBe("risk");
    expect(f[0].evidence).toMatch(/\+25\.0%/);
  });

  it("calls an asking price within the similar homes' band in line", () => {
    const f = interpretMarket({ ...NONE, askingPrice: 404000, compMedianPricePerSqft: 200, subjectSqft: 2000 });
    expect(f[0].tone).toBe("neutral");
  });
});
