import { describe, expect, it } from "vitest";
import { SAMPLE_PRICES, SAMPLE_SALES, SAMPLE_VALUATION } from "./marketingValuation";
import { ANALYZABLE_SAMPLE_ID, sampleAgency, sampleComparables } from "./sampleAgency";
import { evidenceOf, valueRange, EVIDENCE_LEVELS } from "./valuationRange";

const dollars = (text: string): number => Number(text.replace(/[^\d]/g, ""));

describe("the sample valuation on the public pages", () => {
  it("shows what the sample dashboard works out, whatever the day", () => {
    for (const day of ["2026-12-27", "2027-08-03"]) {
      const valuation = sampleAgency(day).valuations[0];
      const found = valueRange(valuation);
      if (found.status !== "ok") throw new Error("no range");
      expect([SAMPLE_VALUATION.low, SAMPLE_VALUATION.midpoint, SAMPLE_VALUATION.high].map(dollars)).toEqual([found.range.low, found.range.midpoint, found.range.high]);
      expect(SAMPLE_VALUATION.evidence).toBe(EVIDENCE_LEVELS[evidenceOf(valuation, day)!.level]);
    }
  });

  it("adds up: what each home sold for, and its adjustment, make the adjusted price", () => {
    expect(SAMPLE_SALES).toHaveLength(SAMPLE_VALUATION.saleCount);
    for (const { soldFor, adjustment, adjusted } of SAMPLE_SALES) {
      const change = adjustment === "None" ? 0 : dollars(adjustment) * (adjustment.startsWith("+") ? 1 : -1);
      expect(dollars(soldFor) + change).toBe(dollars(adjusted));
    }
  });

  it("sets three prices beside the range, lowest first", () => {
    expect(SAMPLE_PRICES.map(({ label }) => label)).toEqual(["Lower price", "Middle price", "Higher price"]);
    expect(SAMPLE_PRICES.map(({ place }) => place)).toEqual(["$8,000 below the lowest adjusted sale", "Inside the value range", "$15,000 above the highest adjusted sale"]);
  });

  it("uses the same sales as the sample listing's own presentation", () => {
    const beside = sampleComparables(ANALYZABLE_SAMPLE_ID);
    expect(beside.map(({ address, price }) => [address, price])).toEqual(SAMPLE_SALES.map(({ address, soldFor }) => [address, dollars(soldFor)]));
    expect(beside.every(({ kind, daysOnMarket }) => kind === "sold" && daysOnMarket !== null)).toBe(true);
  });
});
