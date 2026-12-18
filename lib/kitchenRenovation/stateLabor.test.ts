import { describe, expect, test } from "vitest";
import { NATIONAL_TRADE_WAGES, STATE_CODES, STATE_TRADE_WAGES, isStateCode, stateLaborAdjustmentPercent } from "./stateLabor";

describe("state labour adjustment", () => {
  test("covers the 50 states and DC with a positive wage for every trade", () => {
    expect(STATE_CODES).toHaveLength(51);
    for (const code of STATE_CODES) {
      const { wages } = STATE_TRADE_WAGES[code];
      expect(Math.min(wages.carpenters, wages.electricians, wages.plumbers), code).toBeGreaterThan(10);
    }
  });

  test("is the equal-weight mean of the three trade ratios, as a whole percent", () => {
    const { wages } = STATE_TRADE_WAGES.CA;
    const mean = (wages.carpenters / NATIONAL_TRADE_WAGES.carpenters + wages.electricians / NATIONAL_TRADE_WAGES.electricians + wages.plumbers / NATIONAL_TRADE_WAGES.plumbers) / 3;
    expect(stateLaborAdjustmentPercent("CA")).toBe(Math.round((mean - 1) * 100));
    // CA: 37.89/31.55, 41.28/34.37, 39.58/34.70 -> about +18%.
    expect(stateLaborAdjustmentPercent("CA")).toBe(18);
  });

  test("high-wage states are above the national average and low-wage states below", () => {
    expect(stateLaborAdjustmentPercent("NY")).toBeGreaterThan(0);
    expect(stateLaborAdjustmentPercent("MS")).toBeLessThan(0);
    for (const code of STATE_CODES) {
      expect(Math.abs(stateLaborAdjustmentPercent(code)), code).toBeLessThan(60);
    }
  });

  test("recognises state codes and rejects anything else", () => {
    expect(isStateCode("TX")).toBe(true);
    expect(isStateCode("tx")).toBe(false);
    expect(isStateCode("toString")).toBe(false);
    expect(isStateCode("")).toBe(false);
  });
});
