import { describe, expect, test } from "vitest";
import { totalBasis, totalOf } from "./homeTotals";
import type { PropertyRecord } from "./propertyRecords";

const home = (value: number | null) => ({ value, equity: null, monthlyCashFlow: 0 }) as PropertyRecord;

describe("totalOf", () => {
  test("adds up only the homes that have the figure, and counts them", () => {
    const total = totalOf([home(100), home(null), home(250)], "value");
    expect(total).toEqual({ total: 350, known: 2, homes: 3 });
    expect(totalBasis(total)).toBe("From 2 of 3 properties");
  });
  test("is unknown, not zero, when no home has it", () => {
    const total = totalOf([home(100)], "equity");
    expect(total.total).toBeNull();
    expect(totalBasis(total)).toBe("No property has this figure yet");
  });
  test("a real zero counts as known", () => {
    expect(totalOf([home(1), home(1)], "monthlyCashFlow")).toEqual({ total: 0, known: 2, homes: 2 });
    expect(totalBasis(totalOf([home(1), home(1)], "value"))).toBe("From both properties");
  });
});
