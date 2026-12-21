import { describe, expect, test } from "vitest";
import {
  blurMark, clearedMark, formatChartValue, formatPercent, formatSignedPercent, hoverMark, isMarkStepKey, isTouchPointer,
  labelIndexes, leaveMark, linearScale, median, nearestIndex, niceTicks, paddedDomain, scrubMark, seriesChange, stackLevels,
  stepActiveKey, tapMark, toggleHiddenSeries, type MarkState, snapTicks } from "./chartScale";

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

describe("active mark: hover, tap and leave", () => {
  const nothing: MarkState<string> = clearedMark<string>();

  test("hovering a mark shows it without pinning", () => {
    expect(hoverMark(nothing, "a")).toEqual({ active: "a", isPinned: false });
  });

  test("hovering the mark that is already pinned keeps the pin", () => {
    // Arrange
    const pinned: MarkState<string> = { active: "a", isPinned: true };

    // Act
    const next = hoverMark(pinned, "a");

    // Assert
    expect(next).toBe(pinned);
  });

  test("hovering a different mark replaces a pinned one", () => {
    expect(hoverMark({ active: "a", isPinned: true }, "b")).toEqual({ active: "b", isPinned: false });
  });

  test("a tap opens and pins a mark, and a second tap on it closes it", () => {
    // Act
    const opened = tapMark(nothing, "a");
    const closed = tapMark(opened, "a");

    // Assert
    expect(opened).toEqual({ active: "a", isPinned: true });
    expect(closed).toEqual({ active: null, isPinned: false });
  });

  test("a tap on a mark that is only hovered pins it rather than closing it", () => {
    expect(tapMark({ active: "a", isPinned: false }, "a")).toEqual({ active: "a", isPinned: true });
  });

  test("a tap on another mark moves the pin", () => {
    expect(tapMark({ active: "a", isPinned: true }, "b")).toEqual({ active: "b", isPinned: true });
  });

  test("the pointer leaving closes a hovered mark but not a pinned one", () => {
    const pinned: MarkState<string> = { active: "a", isPinned: true };
    expect(leaveMark({ active: "a", isPinned: false })).toEqual(nothing);
    expect(leaveMark(pinned)).toBe(pinned);
  });

  test("scrubbing with a finger stays pinned; with a mouse it does not", () => {
    expect(scrubMark(3, true)).toEqual({ active: 3, isPinned: true });
    expect(scrubMark(3, false)).toEqual({ active: 3, isPinned: false });
  });

  test("focus leaving a mark closes only that mark", () => {
    const showingB: MarkState<string> = { active: "b", isPinned: true };
    expect(blurMark(showingB, "a")).toBe(showingB);
    expect(blurMark(showingB, "b")).toEqual(nothing);
  });

  test("touch and pen count as tapping pointers, a mouse does not", () => {
    expect(isTouchPointer("touch")).toBe(true);
    expect(isTouchPointer("pen")).toBe(true);
    expect(isTouchPointer("mouse")).toBe(false);
    expect(isTouchPointer("")).toBe(false);
  });
});

describe("stepActiveKey", () => {
  const keys = [0, 1, 2, 3];

  test("arrows move one mark and stop at the ends", () => {
    expect(stepActiveKey(keys, 1, "ArrowRight")).toBe(2);
    expect(stepActiveKey(keys, 1, "ArrowLeft")).toBe(0);
    expect(stepActiveKey(keys, 3, "ArrowRight")).toBe(3);
    expect(stepActiveKey(keys, 0, "ArrowLeft")).toBe(0);
  });

  test("from nothing, Right starts at the first mark and Left at the last", () => {
    expect(stepActiveKey(keys, null, "ArrowRight")).toBe(0);
    expect(stepActiveKey(keys, null, "ArrowLeft")).toBe(3);
  });

  test("Home and End jump to the first and last mark", () => {
    expect(stepActiveKey(keys, 2, "Home")).toBe(0);
    expect(stepActiveKey(keys, 1, "End")).toBe(3);
  });

  test("other keys and empty charts change nothing", () => {
    expect(stepActiveKey(keys, 2, "Enter")).toBe(2);
    expect(stepActiveKey([], null, "ArrowRight")).toBeNull();
    expect(isMarkStepKey("Tab")).toBe(false);
    expect(isMarkStepKey("End")).toBe(true);
  });

  test("a current mark that is no longer drawn is treated as nothing", () => {
    expect(stepActiveKey(["a", "b"], "gone", "ArrowRight")).toBe("a");
  });
});

describe("toggleHiddenSeries", () => {
  const all = ["base", "optimistic", "pessimistic"];

  test("hides a visible series and shows a hidden one, without mutating the input", () => {
    // Arrange
    const hidden: string[] = [];

    // Act
    const afterHide = toggleHiddenSeries(hidden, "optimistic", all);
    const afterShow = toggleHiddenSeries(afterHide, "optimistic", all);

    // Assert
    expect(afterHide).toEqual(["optimistic"]);
    expect(afterShow).toEqual([]);
    expect(hidden).toEqual([]);
  });

  test("refuses to hide the last visible series", () => {
    expect(toggleHiddenSeries(["optimistic", "pessimistic"], "base", all)).toEqual(["optimistic", "pessimistic"]);
  });

  test("refuses to hide a locked series but still lets it be shown", () => {
    expect(toggleHiddenSeries([], "base", all, ["base"])).toEqual([]);
    expect(toggleHiddenSeries(["base"], "base", all, ["base"])).toEqual([]);
  });

  test("ignores a key the chart does not have", () => {
    expect(toggleHiddenSeries([], "unknown", all)).toEqual([]);
  });
});

describe("formatPercent / formatSignedPercent", () => {
  test("uses a true minus sign and one decimal by default", () => {
    expect(formatPercent(6.84)).toBe("6.8%");
    expect(formatPercent(-0.44)).toBe("\u22120.4%");
    expect(formatPercent(12, 0)).toBe("12%");
  });

  test("never shows a signed zero", () => {
    expect(formatPercent(-0.04)).toBe("0.0%");
    expect(formatSignedPercent(0)).toBe("0.0%");
    expect(formatSignedPercent(0.04)).toBe("0.0%");
  });

  test("signed form marks gains with a plus", () => {
    expect(formatSignedPercent(2.5)).toBe("+2.5%");
    expect(formatSignedPercent(-2.5)).toBe("\u22122.5%");
  });

  test("shows a dash when there is no number", () => {
    expect(formatPercent(Number.NaN)).toBe("\u2014");
    expect(formatSignedPercent(Number.POSITIVE_INFINITY)).toBe("\u2014");
  });
});

describe("formatChartValue", () => {
  test("currency is whole dollars with a true minus sign", () => {
    expect(formatChartValue(425000, "currency")).toBe("$425,000");
    expect(formatChartValue(-1920.4, "currency")).toBe("\u2212$1,920");
    expect(formatChartValue(-0.3, "currency")).toBe("$0");
  });

  test("signed currency marks gains and losses, and leaves zero unsigned", () => {
    expect(formatChartValue(1500, "signedCurrency")).toBe("+$1,500");
    expect(formatChartValue(-1500, "signedCurrency")).toBe("\u2212$1,500");
    expect(formatChartValue(0, "signedCurrency")).toBe("$0");
  });

  test("percent formats defer to the percent formatters", () => {
    expect(formatChartValue(6.84, "percent")).toBe("6.8%");
    expect(formatChartValue(-1.2, "signedPercent")).toBe("\u22121.2%");
  });

  test("plain numbers keep up to two decimals and a true minus sign", () => {
    expect(formatChartValue(312.456, "number")).toBe("312.46");
    expect(formatChartValue(-45, "number")).toBe("\u221245");
  });

  test("shows a dash for a missing value in every format", () => {
    expect(formatChartValue(Number.NaN, "currency")).toBe("\u2014");
    expect(formatChartValue(Number.NEGATIVE_INFINITY, "number")).toBe("\u2014");
  });
});

describe("snapTicks", () => {
  test("moves fractional ticks onto whole steps and drops duplicates", () => {
    expect(snapTicks([244, 244.2, 244.4, 244.6, 244.8, 245], 1, 243.9, 245.1)).toEqual([244, 245]);
  });
  test("leaves ticks already on the step alone", () => {
    expect(snapTicks([0, 50, 100], 1, 0, 100)).toEqual([0, 50, 100]);
  });
  test("drops a snapped tick that falls outside the domain", () => {
    expect(snapTicks([244.2, 244.8], 1, 244.1, 244.9)).toEqual([]);
  });
  test("a step that is not positive changes nothing", () => {
    expect(snapTicks([1.5, 2.5], 0, 0, 3)).toEqual([1.5, 2.5]);
  });
});
