import { describe, expect, test } from "vitest";
import { summarizeSellingSpeed } from "./sellingSpeed";

const RULES = { fastSaleDays: 30, slowSaleDays: 60 };

describe("summarizeSellingSpeed", () => {
  test("counts listings at or under the fast mark, at or over the slow mark, and between", () => {
    const summary = summarizeSellingSpeed([5, 30, 31, 59, 60, 120], RULES)!;

    expect(summary).toMatchObject({ count: 6, fastCount: 2, betweenCount: 2, slowCount: 2 });
  });

  test("ignores listings with no days-on-market figure", () => {
    const summary = summarizeSellingSpeed([10, null, 70, null], RULES)!;

    expect(summary).toMatchObject({ count: 2, fastCount: 1, slowCount: 1, betweenCount: 0 });
  });

  test("ignores negative figures as bad data", () => {
    expect(summarizeSellingSpeed([-3, 12], RULES)!.count).toBe(1);
  });

  test("reports the shortest and longest time listed", () => {
    expect(summarizeSellingSpeed([44, 7, 90], RULES)).toMatchObject({ shortest: 7, longest: 90 });
  });

  test("is null when no listing reports its days on market", () => {
    expect(summarizeSellingSpeed([], RULES)).toBeNull();
    expect(summarizeSellingSpeed([null, null], RULES)).toBeNull();
  });
});
