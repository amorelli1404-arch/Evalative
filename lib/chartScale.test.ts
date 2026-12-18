import { describe, expect, test } from "vitest";
import { labelIndexes, linearScale, median, nearestIndex, niceTicks, paddedDomain, seriesChange, stackLevels } from "./chartScale";

describe("median", () => {
  test("is null for no values, the middle for odd counts and the mean of the middle two for even", () => {
    expect(median([])).toBeNull();
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  test("does not reorder the caller's array", () => {
    const values = [3, 1, 2];
    median(values);
    expect(values).toEqual([3, 1, 2]);
  });
});

describe("paddedDomain", () => {
  test("adds the same share of the range to both ends", () => {
    expect(paddedDomain([100, 200], 0.1)).toEqual([90, 210]);
  });

  test("still returns a usable range when every value is the same", () => {
    const [low, high] = paddedDomain([250, 250], 0.1);
    expect(low).toBeLessThan(250);
    expect(high).toBeGreaterThan(250);
  });

  test("returns 0..1 for no values", () => {
    expect(paddedDomain([], 0.1)).toEqual([0, 1]);
  });
});

describe("linearScale", () => {
  test("maps the domain ends to the range ends, including an inverted range", () => {
    const y = linearScale([0, 100], [200, 0]);
    expect(y(0)).toBe(200);
    expect(y(100)).toBe(0);
    expect(y(25)).toBe(150);
  });

  test("returns the middle of the range for an empty domain rather than dividing by zero", () => {
    expect(linearScale([5, 5], [0, 100])(5)).toBe(50);
  });
});

describe("niceTicks", () => {
  test("uses round steps inside the domain", () => {
    expect(niceTicks(0, 100, 4)).toEqual([0, 25, 50, 75, 100]);
    expect(niceTicks(212, 238, 4)).toEqual([215, 220, 225, 230, 235]);
  });

  test("handles fractional ranges without floating-point noise", () => {
    expect(niceTicks(0.1, 0.5, 4)).toEqual([0.1, 0.2, 0.3, 0.4, 0.5]);
  });

  test("gives the single value when the domain has no width", () => {
    expect(niceTicks(7, 7, 4)).toEqual([7]);
  });
});

describe("seriesChange", () => {
  test("measures first to last", () => {
    expect(seriesChange([200, 230])).toEqual({ absolute: 30, percent: 15 });
    expect(seriesChange([400, 380, 300])).toEqual({ absolute: -100, percent: -25 });
  });

  test("is null for fewer than two points, and has no percent from a zero start", () => {
    expect(seriesChange([5])).toBeNull();
    expect(seriesChange([0, 10])).toEqual({ absolute: 10, percent: null });
  });
});

describe("labelIndexes", () => {
  test("labels every point when they fit", () => {
    expect(labelIndexes(4, 6)).toEqual([0, 1, 2, 3]);
  });

  test("keeps labels a constant distance apart, counted back from the last point", () => {
    expect(labelIndexes(21, 5)).toEqual([0, 5, 10, 15, 20]);
    expect(labelIndexes(17, 4)).toEqual([4, 10, 16]);
    expect(labelIndexes(17, 6)).toEqual([0, 4, 8, 12, 16]);
  });

  test("copes with zero or one point and a limit of one", () => {
    expect(labelIndexes(0, 5)).toEqual([]);
    expect(labelIndexes(1, 5)).toEqual([0]);
    expect(labelIndexes(9, 1)).toEqual([8]);
  });
});

describe("nearestIndex", () => {
  test("finds the closest position, preferring the earlier one on a tie", () => {
    expect(nearestIndex([0, 10, 20], 14)).toBe(1);
    expect(nearestIndex([0, 10, 20], 16)).toBe(2);
    expect(nearestIndex([0, 10], 5)).toBe(0);
    expect(nearestIndex([0, 10, 20], -50)).toBe(0);
  });

  test("is -1 when there is nothing to find", () => {
    expect(nearestIndex([], 3)).toBe(-1);
  });
});

describe("stackLevels", () => {
  test("keeps well-separated dots on the baseline", () => {
    expect(stackLevels([0, 20, 40], 10)).toEqual([0, 0, 0]);
  });

  test("lifts a dot that would overlap its neighbour, in the caller's order", () => {
    expect(stackLevels([30, 0, 4, 8], 10)).toEqual([0, 0, 1, 2]);
  });

  test("reuses a lower level as soon as there is room", () => {
    expect(stackLevels([0, 4, 12], 10)).toEqual([0, 1, 0]);
  });
});
