import { describe, expect, test } from "vitest";
import { countAt, easeOutCubic } from "./motion";

describe("easeOutCubic", () => {
  test("starts at 0, ends at 1 and is clamped outside that range", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(-3)).toBe(0);
    expect(easeOutCubic(7)).toBe(1);
  });

  test("moves fastest at the start", () => {
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
    expect(easeOutCubic(0.25)).toBeGreaterThan(0.25);
  });
});

describe("countAt", () => {
  test("starts at the old value and lands exactly on the new one", () => {
    expect(countAt(0, 425000, 0)).toBe(0);
    expect(countAt(0, 425000, 1)).toBe(425000);
    expect(countAt(0, 425000, 1.4)).toBe(425000);
  });

  test("never overshoots and never shows fractions of a whole-number target", () => {
    for (let step = 0; step <= 20; step += 1) {
      const shown = countAt(20243, 56421, step / 20);
      expect(Number.isInteger(shown)).toBe(true);
      expect(shown).toBeGreaterThanOrEqual(20243);
      expect(shown).toBeLessThanOrEqual(56421);
    }
  });

  test("counts down as well as up, and keeps one decimal for a decimal target", () => {
    expect(countAt(100, 0, 0.5)).toBe(13); // 100 - 100 x 0.875 = 12.5 -> 13
    expect(countAt(0, 6.8, 0.5)).toBe(6);  // 5.95 -> one decimal 6.0
    expect(countAt(0, 6.8, 1)).toBe(6.8);
  });

  test("shows the target straight away when either end is not a number", () => {
    expect(countAt(Number.NaN, 500, 0.3)).toBe(500);
    expect(countAt(0, Number.POSITIVE_INFINITY, 0.3)).toBe(Number.POSITIVE_INFINITY);
  });
});
