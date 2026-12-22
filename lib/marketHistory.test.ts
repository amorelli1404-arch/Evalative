/**
 * lib/marketHistory.test.ts
 *
 * Hand-checkable cases for the local market history series: ordering,
 * dropping (never zeroing) missing months, change over the period, the
 * "too few points" rule and the neighborhood / metro index comparison.
 */

import { describe, expect, it } from "vitest";
import {
  INDEX_BASE,
  MIN_HISTORY_POINTS,
  cleanSeries,
  compareIndexSeries,
  compareWithYearBefore,
  formatMonthLabel,
  formatMonthName,
  hasEnoughPoints,
  lastMonths,
  metricSeries,
  monthStartDate,
  periodChangePercent,
  type MarketHistoryRow,
} from "./marketHistory";

const row = (month: string, price: number | null, days: number | null, listings: number | null): MarketHistoryRow => ({
  month,
  median_listing_price: price,
  median_days_on_market: days,
  active_listing_count: listings,
});

describe("metricSeries", () => {
  it("sorts months oldest first whatever order the API returned them in", () => {
    // Arrange
    const history = [row("2026-08-01", 410000, 30, 50), row("2026-06-01", 400000, 40, 60), row("2026-07-01", 405000, 35, 55)];

    // Act
    const series = metricSeries(history, "price");

    // Assert
    expect(series.points.map((p) => p.date)).toEqual(["2026-06-01", "2026-07-01", "2026-08-01"]);
    expect(series.points.map((p) => p.value)).toEqual([400000, 405000, 410000]);
  });

  it("drops a month with no figure instead of reading it as zero", () => {
    // Arrange
    const history = [row("2026-06-01", 400000, 40, 60), row("2026-07-01", null, 35, 55), row("2026-08-01", 410000, 30, 50)];

    // Act
    const series = metricSeries(history, "price");

    // Assert
    expect(series.points.map((p) => p.value)).toEqual([400000, 410000]);
    expect(series.missingCount).toBe(1);
    expect(series.hasEnoughPoints).toBe(false);
  });

  it("reads each metric from its own column", () => {
    // Arrange
    const history = [row("2026-06-01", 400000, 40, 60), row("2026-07-01", 405000, 35, 55), row("2026-08-01", 410000, 30, 50)];

    // Act
    const days = metricSeries(history, "days");
    const listings = metricSeries(history, "listings");

    // Assert
    expect(days.points.map((p) => p.value)).toEqual([40, 35, 30]);
    expect(listings.points.map((p) => p.value)).toEqual([60, 55, 50]);
  });

  it("reports the change from the first month to the last as a percent", () => {
    // Arrange
    const history = [row("2026-06-01", 400000, 40, 60), row("2026-07-01", 405000, 35, 55), row("2026-08-01", 410000, 30, 50)];

    // Act
    const price = metricSeries(history, "price");
    const days = metricSeries(history, "days");

    // Assert: 400,000 -> 410,000 is +2.5%; 40 -> 30 days is -25%.
    expect(price.changePercent).toBeCloseTo(2.5, 6);
    expect(days.changePercent).toBeCloseTo(-25, 6);
  });

  it("keeps a month with zero homes for sale but drops a zero asking price", () => {
    // Arrange
    const history = [row("2026-06-01", 0, 40, 0), row("2026-07-01", 405000, 35, 4), row("2026-08-01", 410000, 30, 6)];

    // Act
    const listings = metricSeries(history, "listings");
    const price = metricSeries(history, "price");

    // Assert
    expect(listings.points.map((p) => p.value)).toEqual([0, 4, 6]);
    expect(listings.changePercent).toBeNull();
    expect(price.points.map((p) => p.value)).toEqual([405000, 410000]);
  });

  it("returns an empty series without enough points for an empty history", () => {
    // Arrange
    const history: MarketHistoryRow[] = [];

    // Act
    const series = metricSeries(history, "price");

    // Assert
    expect(series).toEqual({ points: [], changePercent: null, hasEnoughPoints: false, missingCount: 0 });
  });

  it("does not change the history it was given", () => {
    // Arrange
    const history = [row("2026-08-01", 410000, 30, 50), row("2026-06-01", 400000, 40, 60)];
    const before = JSON.parse(JSON.stringify(history));

    // Act
    metricSeries(history, "price");

    // Assert
    expect(history).toEqual(before);
  });
});

describe("cleanSeries", () => {
  it("drops unreadable dates, non-finite values and negative values", () => {
    // Arrange
    const points = [
      { date: "not a date", value: 5 },
      { date: "2026-01-01", value: Number.NaN },
      { date: "2026-02-01", value: -3 },
      { date: "2026-03-01", value: 7 },
    ];

    // Act
    const cleaned = cleanSeries(points, true);

    // Assert
    expect(cleaned).toEqual([{ date: "2026-03-01", value: 7 }]);
  });

  it("keeps the later entry when a month is listed twice", () => {
    // Arrange
    const points = [{ date: "2026-03-01", value: 7 }, { date: "2026-03-01", value: 9 }];

    // Act
    const cleaned = cleanSeries(points, true);

    // Assert
    expect(cleaned).toEqual([{ date: "2026-03-01", value: 9 }]);
  });

  it("orders year-month dates across a year boundary", () => {
    // Arrange
    const points = [{ date: "2026-01", value: 2 }, { date: "2025-12", value: 1 }];

    // Act
    const cleaned = cleanSeries(points, true);

    // Assert
    expect(cleaned.map((p) => p.date)).toEqual(["2025-12", "2026-01"]);
  });
});

describe("periodChangePercent and hasEnoughPoints", () => {
  it("has no change for a single point or a zero start", () => {
    // Arrange
    const single = [{ date: "2026-01-01", value: 10 }];
    const zeroStart = [{ date: "2026-01-01", value: 0 }, { date: "2026-02-01", value: 10 }];

    // Act
    const results = [periodChangePercent(single), periodChangePercent(zeroStart)];

    // Assert
    expect(results).toEqual([null, null]);
  });

  it("needs at least the named minimum number of points", () => {
    // Arrange
    const tooFew = Array.from({ length: MIN_HISTORY_POINTS - 1 }, (_, i) => i);
    const enough = Array.from({ length: MIN_HISTORY_POINTS }, (_, i) => i);

    // Act
    const results = [hasEnoughPoints(tooFew), hasEnoughPoints(enough)];

    // Assert
    expect(results).toEqual([false, true]);
  });
});

describe("month formatting", () => {
  it("formats a month for an axis, for text and as a first-of-month date", () => {
    // Arrange
    const month = "2026-11-01";

    // Act
    const formatted = [formatMonthLabel(month), formatMonthName(month), monthStartDate("2026-11")];

    // Assert
    expect(formatted).toEqual(["Nov 2026", "November 2026", "2026-11-01"]);
  });

  it("leaves text that is not a date as given and has no start date for it", () => {
    // Arrange
    const notADate = "last month";

    // Act
    const formatted = [formatMonthLabel(notADate), formatMonthName(notADate), monthStartDate(notADate), monthStartDate(null)];

    // Assert
    expect(formatted).toEqual(["last month", "last month", null, null]);
  });
});

describe("compareIndexSeries", () => {
  const tract = [
    { period_end: "2022-12-31", index_value: 200 },
    { period_end: "2023-12-31", index_value: 210 },
    { period_end: "2024-12-31", index_value: 220 },
  ];
  const metro = [
    { period_end: "2022-12-31", index_value: 300 },
    { period_end: "2023-06-30", index_value: 305 },
    { period_end: "2023-12-31", index_value: 309 },
    { period_end: "2024-12-31", index_value: 330 },
    { period_end: "2025-03-31", index_value: 340 },
  ];

  it("compares the two indexes only on the periods both report, each rebased to 100", () => {
    // Arrange: tract is annual, metro quarterly; they share three year ends.

    // Act
    const comparison = compareIndexSeries(tract, metro);

    // Assert
    expect(comparison.dates).toEqual(["2022-12-31", "2023-12-31", "2024-12-31"]);
    expect(comparison.lines.map((line) => line.key)).toEqual(["neighborhood", "metro"]);
    expect(comparison.lines[0].values[0]).toBe(INDEX_BASE);
    expect(comparison.lines[0].values[2]).toBeCloseTo(110, 6);
    expect(comparison.lines[1].values[0]).toBe(INDEX_BASE);
    expect(comparison.lines[1].values[1]).toBeCloseTo(103, 6);
    expect(comparison.lines[1].values[2]).toBeCloseTo(110, 6);
    expect(comparison.lines[0].changePercent).toBeCloseTo(10, 6);
    expect(comparison.hasEnoughPoints).toBe(true);
    expect(comparison.isMissingSharedPeriods).toBe(false);
  });

  it("draws the neighborhood index alone when the metro index is missing", () => {
    // Arrange
    const noMetro = null;

    // Act
    const comparison = compareIndexSeries(tract, noMetro);

    // Assert
    expect(comparison.lines.map((line) => line.key)).toEqual(["neighborhood"]);
    expect(comparison.dates).toHaveLength(3);
    expect(comparison.isMissingSharedPeriods).toBe(false);
  });

  it("falls back to the metro index when the two share too few periods and the neighborhood one is short", () => {
    // Arrange
    const shortTract = [{ period_end: "2024-12-31", index_value: 220 }, { period_end: "2025-12-31", index_value: 230 }];

    // Act
    const comparison = compareIndexSeries(shortTract, metro);

    // Assert
    expect(comparison.lines.map((line) => line.key)).toEqual(["metro"]);
    expect(comparison.dates).toHaveLength(5);
    expect(comparison.hasEnoughPoints).toBe(true);
    expect(comparison.isMissingSharedPeriods).toBe(true);
  });

  it("reports too few points when neither index has a usable history", () => {
    // Arrange
    const onePoint = [{ period_end: "2024-12-31", index_value: 220 }];

    // Act
    const none = compareIndexSeries(null, null);
    const short = compareIndexSeries(onePoint, null);

    // Assert
    expect(none).toEqual({ dates: [], lines: [], hasEnoughPoints: false, isMissingSharedPeriods: false });
    expect(short.hasEnoughPoints).toBe(false);
    expect(short.lines[0].values).toEqual([INDEX_BASE]);
  });
});

describe("periods", () => {
  const months = Array.from({ length: 30 }, (_, i) => ({ date: `${2024 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-01`, value: i }));

  it("keeps the latest month and the same month a year before", () => {
    const year = lastMonths(months, 12);
    expect([year[0].date, year[year.length - 1].date, year.length]).toEqual(["2025-06-01", "2026-06-01", 13]);
    expect(lastMonths(months, null)).toEqual(months);
    expect(lastMonths([], 12)).toEqual([]);
  });

  it("pairs each of the last twelve months with a year earlier", () => {
    const pairs = compareWithYearBefore(months);
    expect(pairs).toHaveLength(12);
    expect(pairs[0]).toEqual({ date: "2025-07-01", value: 18, yearBefore: 6 });
    expect(pairs.every((pair) => pair.value - pair.yearBefore === 12)).toBe(true);
  });

  it("leaves out a month missing from the earlier year", () => {
    expect(compareWithYearBefore(months.filter((point) => point.date !== "2024-07-01"))).toHaveLength(11);
  });
});
