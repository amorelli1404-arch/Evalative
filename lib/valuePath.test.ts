import { describe, expect, test } from "vitest";
import { PATH_YEARS, ownedShare, projectValuePath } from "./valuePath";

const HOME = { value: 400000, equity: 100000, monthlyCashFlow: -200, growthPercent: 3, interestRatePercent: 6, loanTermYears: 30 };

describe("projectValuePath", () => {
  test("starts from today's own figures", () => {
    const path = projectValuePath(HOME);
    expect(path.years).toHaveLength(PATH_YEARS + 1);
    expect(path.value[0]).toBe(400000);
    expect(path.equity?.[0]).toBeCloseTo(100000, 2);
    expect(path.cashFlow?.[0]).toBeCloseTo(0);
  });

  test("grows the value at the rate given and adds up the cash flow", () => {
    const path = projectValuePath(HOME);
    expect(path.value[1]).toBeCloseTo(412000);
    expect(path.cashFlow?.[10]).toBe(-24000);
  });

  test("equity rises as the loan is paid, even when the value does not", () => {
    const path = projectValuePath({ ...HOME, growthPercent: 0 });
    expect(path.equity?.[10]).toBeGreaterThan(100000);
    expect(path.equity?.[10]).toBeLessThan(400000);
  });

  test("a home without a loan is all equity", () => {
    const path = projectValuePath({ ...HOME, equity: 400000 });
    expect(path.equity).toEqual(path.value);
  });

  test("leaves out what it has no figure for", () => {
    const path = projectValuePath({ ...HOME, equity: null, monthlyCashFlow: null });
    expect(path.equity).toBeNull();
    expect(path.cashFlow).toBeNull();
  });
});

describe("ownedShare", () => {
  test("is the equity over the value, kept between 0 and 100", () => {
    expect(ownedShare(400000, 100000)).toBe(25);
    expect(ownedShare(400000, -50000)).toBe(0);
    expect(ownedShare(400000, 500000)).toBe(100);
  });
  test("is unknown without both figures", () => {
    expect(ownedShare(null, 1)).toBeNull();
    expect(ownedShare(1, null)).toBeNull();
    expect(ownedShare(0, 0)).toBeNull();
  });
});
