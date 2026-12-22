import { describe, expect, test } from "vitest";
import {
  axisGutter, clearerBottomCorner, clearerEdge, dipsBelowZero, formatAxisCurrency, linePath, linesBetween, linesSignature, markerLabels, plotDomain,
  plotLines, resampleLine, startingLines, timeLabelIndexes, type PlotLine,
} from "./chartPlot";

describe("plotDomain", () => {
  test("pads both ends when figures fall on both sides of zero", () => {
    expect(plotDomain([-100, 100], 0.1, true)).toEqual([-120, 120]);
  });

  test("gives figures that are never negative no room below zero", () => {
    expect(plotDomain([0, 100], 0.1, true)).toEqual([0, 110]);
    expect(plotDomain([5, 100], 0.1, false)[0]).toBe(0);
  });

  test("ends at zero when every figure is below it", () => {
    expect(plotDomain([-100, -50], 0.1, true)).toEqual([-110, 0]);
  });

  test("does not reach for zero unless asked to", () => {
    expect(plotDomain([300, 400], 0.1, false)).toEqual([290, 410]);
  });

  test("still has a height when every figure is zero", () => {
    const [low, high] = plotDomain([0, 0], 0.1, true);
    expect(low).toBe(0);
    expect(high).toBeGreaterThan(0);
  });
});

describe("dipsBelowZero", () => {
  test("is true when a series crosses zero or starts on it and falls", () => {
    expect(dipsBelowZero([-20, 5])).toBe(true);
    expect(dipsBelowZero([0, -10])).toBe(true);
  });

  test("is false when the figures stay on one side", () => {
    expect(dipsBelowZero([0, 10])).toBe(false);
    expect(dipsBelowZero([-10, -20])).toBe(false);
  });
});

describe("formatAxisCurrency", () => {
  test("keeps ticks between whole thousands apart", () => {
    expect([390_000, 392_500, 395_000].map(formatAxisCurrency)).toEqual(["$390k", "$392.5k", "$395k"]);
  });

  test("keeps ticks above a million apart", () => {
    expect([1_200_000, 1_205_000, 1_250_000].map(formatAxisCurrency)).toEqual(["$1.20m", "$1.205m", "$1.25m"]);
  });

  test("puts a true minus before the dollar sign and leaves zero plain", () => {
    expect(formatAxisCurrency(-50_000)).toBe("−$50k");
    expect(formatAxisCurrency(0)).toBe("$0");
    expect(formatAxisCurrency(750)).toBe("$750");
  });
});

describe("axisGutter", () => {
  test("grows with the longest label, in even steps", () => {
    expect(axisGutter(["$0", "$50k"])).toBe(48);
    expect(axisGutter(["$0", "−$100k"])).toBe(64);
    expect(axisGutter(["−$150k", "$0"])).toBe(axisGutter(["−$100k"]));
  });
});

describe("timeLabelIndexes", () => {
  const years = Array.from({ length: 8 }, (_, i) => (i === 0 ? "Purchase" : `Year ${i}`));
  const xsOver = (count: number, width: number) => Array.from({ length: count }, (_, i) => (i / (count - 1)) * width);

  test("labels every year where there is room", () => {
    expect(timeLabelIndexes(years, xsOver(8, 1000))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  test("on a narrow chart keeps the first and last point labelled", () => {
    const picked = timeLabelIndexes(years, xsOver(8, 230));
    expect(picked[0]).toBe(0);
    expect(picked[picked.length - 1]).toBe(7);
    expect(picked.length).toBeLessThan(5);
  });

  test("drops the dates in between before it drops the first one", () => {
    const dates = ["Jan 1, 2026", "Feb 1, 2026", "Mar 1, 2026", "Apr 1, 2026"];
    expect(timeLabelIndexes(dates, xsOver(4, 240))).toEqual([0, 3]);
    expect(timeLabelIndexes(dates, xsOver(4, 120))).toEqual([3]);
  });

  test("allows for the end labels being set inside the plot, where they reach towards their neighbours", () => {
    const dates = ["Mar 2, 2026", "May 4, 2026", "Jul 6, 2026", "Sep 7, 2026", "Nov 2, 2026"];
    expect(timeLabelIndexes(dates, xsOver(5, 490))).toEqual([0, 2, 4]);
    expect(timeLabelIndexes(dates, xsOver(5, 650))).toEqual([0, 1, 2, 3, 4]);
  });

  test("copes with one point and with none", () => {
    expect(timeLabelIndexes(["Today"], [0])).toEqual([0]);
    expect(timeLabelIndexes([], [])).toEqual([]);
  });
});

describe("resampleLine", () => {
  test("reads the same shape at more or fewer points", () => {
    expect(resampleLine([0, 1], 3)).toEqual([0, 0.5, 1]);
    expect(resampleLine([0, 0.5, 1], 2)).toEqual([0, 1]);
  });

  test("returns the line as it is when the count matches", () => {
    const heights = [0.2, 0.4];
    expect(resampleLine(heights, 2)).toBe(heights);
  });
});

describe("startingLines and linesBetween", () => {
  const shown: PlotLine[] = [{ key: "base", heights: [0, 1] }, { key: "best", heights: [0.5, 0.5] }];

  test("a line that stays sets off from its own old place", () => {
    const from = startingLines(shown, [{ key: "best", heights: [1, 1] }]);
    expect(from).toEqual([{ key: "best", heights: [0.5, 0.5] }]);
  });

  test("a new line sets off from the one it replaces", () => {
    const from = startingLines(shown, [{ key: "value", heights: [1, 1, 1] }, { key: "loan", heights: [0, 0, 0] }]);
    expect(from).toEqual([{ key: "value", heights: [0, 0.5, 1] }, { key: "loan", heights: [0.5, 0.5, 0.5] }]);
  });

  test("a line with nothing before it starts where it ends", () => {
    const target = [{ key: "base", heights: [0.3, 0.6] }];
    expect(startingLines([], target)).toEqual(target);
  });

  test("moves in a straight line and ends exactly on the new figures", () => {
    const to: PlotLine[] = [{ key: "base", heights: [1, 0] }];
    const from: PlotLine[] = [{ key: "base", heights: [0, 1] }];
    expect(linesBetween(from, to, 0.25)[0].heights).toEqual([0.25, 0.75]);
    expect(linesBetween(from, to, 1)).toBe(to);
  });

  test("the signature changes with the figures, not with the object", () => {
    expect(linesSignature(shown)).toBe(linesSignature(shown.map((line) => ({ ...line }))));
    expect(linesSignature(shown)).not.toBe(linesSignature([{ key: "base", heights: [0, 0.9] }, shown[1]]));
  });
});

describe("plotLines and linePath", () => {
  test("turns values into heights between the ends of the range", () => {
    expect(plotLines([{ key: "a", values: [0, 50, 100] }], [0, 100])).toEqual([{ key: "a", heights: [0, 0.5, 1] }]);
  });

  test("draws straight segments through every point", () => {
    expect(linePath([0, 10], [5, 7.25])).toBe("M0.0 5.0 L10.0 7.3");
  });
});

describe("clearerEdge", () => {
  test("keeps the tooltip away from the lines", () => {
    const falling: PlotLine[] = [{ key: "a", heights: [1, 0.95, 0.9, 0.8, 0.6, 0.2] }];
    expect(clearerEdge(falling, "right")).toBe("bottom");
    const low: PlotLine[] = [{ key: "a", heights: [0.1, 0.15, 0.2, 0.3] }];
    expect(clearerEdge(low, "left")).toBe("top");
  });
});

describe("clearerBottomCorner", () => {
  test("is the end where the lines stand higher", () => {
    expect(clearerBottomCorner([{ key: "rising", heights: [0, 0.4, 0.7, 1] }])).toBe("right");
    expect(clearerBottomCorner([{ key: "falling", heights: [1, 0.7, 0.4, 0] }])).toBe("left");
  });
});

describe("markerLabels", () => {
  test("reads towards the middle of the chart", () => {
    expect(markerLabels([{ x: 100, width: 80 }, { x: 400, width: 80 }], 500)).toEqual([{ side: "right", x: 106 }, { side: "left", x: 394 }]);
  });

  test("turns away from the line of a label above it", () => {
    // Read to the right, the second label would run into the first one's line at 240.
    const [, second] = markerLabels([{ x: 240, width: 60 }, { x: 150, width: 100 }], 500);
    expect(second).toEqual({ side: "left", x: 144 });
  });

  test("stays put when the other side has no room", () => {
    const [, second] = markerLabels([{ x: 140, width: 60 }, { x: 60, width: 100 }], 500);
    expect(second.side).toBe("right");
  });

  test("lets two lines at the same place keep their labels on one side", () => {
    expect(markerLabels([{ x: 400, width: 80 }, { x: 400, width: 80 }], 500).map((label) => label.side)).toEqual(["left", "left"]);
  });

  test("pulls a label inward where the chart is too narrow for it", () => {
    expect(markerLabels([{ x: 140, width: 200 }], 260)).toEqual([{ side: "left", x: 200 }]);
  });
});
