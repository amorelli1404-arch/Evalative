/**
 * lib/valuationHistory.test.ts
 *
 * The browser-side valuation history: what gets recorded, which entry counts
 * as "previous", the comparison itself, and what survives a round trip
 * through storage.
 */

import { describe, expect, test } from "vitest";
import {
  MAX_VALUATIONS_PER_PROPERTY,
  VALUATION_HISTORY_STORAGE_KEY,
  compareValuations,
  parseValuationHistory,
  previousValuation,
  readValuationHistory,
  recordValuation,
  valuationSeries,
  writeValuationHistory,
  type ValuationHistory,
} from "./valuationHistory";

const JUNE = { propertyId: "p1", value: 420000, asOf: "2026-06-01" };
const SEPTEMBER = { propertyId: "p1", value: 431000, asOf: "2026-09-01" };
const DECEMBER = { propertyId: "p1", value: 428000, asOf: "2026-12-01" };

function memoryStorage(initial: Record<string, string> = {}) {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (key: string) => (key in data ? data[key] : null),
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
  };
}

describe("recordValuation", () => {
  test("appends a new valuation without changing the history it was given", () => {
    const before: ValuationHistory = [JUNE];

    const after = recordValuation(before, SEPTEMBER);

    expect(after).toEqual([JUNE, SEPTEMBER]);
    expect(before).toEqual([JUNE]);
  });

  test("ignores a re-update of a valuation already recorded for that date", () => {
    const history: ValuationHistory = [JUNE];

    expect(recordValuation(history, { ...JUNE, value: 999999 })).toBe(history);
    expect(recordValuation(history, { ...JUNE, asOf: "2026-06-01T00:00:00.000Z" })).toBe(history);
  });

  test("keeps each property's history separate", () => {
    const history = recordValuation([JUNE], { propertyId: "p2", value: 610000, asOf: "2026-06-01" });

    expect(history).toHaveLength(2);
    expect(previousValuation(history, "p2", "2026-12-01")?.value).toBe(610000);
    expect(previousValuation(history, "p1", "2026-12-01")?.value).toBe(420000);
  });

  test("refuses an entry with no property id, so demo figures cannot be stored as real", () => {
    const history: ValuationHistory = [JUNE];

    expect(recordValuation(history, { propertyId: "", value: 418000, asOf: "2026-03-01" })).toBe(history);
  });

  test("refuses a value that is not a positive number and a date that cannot be read", () => {
    const history: ValuationHistory = [];

    expect(recordValuation(history, { ...JUNE, value: 0 })).toBe(history);
    expect(recordValuation(history, { ...JUNE, value: Number.NaN })).toBe(history);
    expect(recordValuation(history, { ...JUNE, asOf: "not a date" })).toBe(history);
  });

  test("drops the oldest entries of a property beyond the limit and leaves other properties alone", () => {
    const other = { propertyId: "p2", value: 610000, asOf: "2020-01-01" };
    let history: ValuationHistory = [other];
    for (let month = 0; month < MAX_VALUATIONS_PER_PROPERTY + 3; month += 1) {
      history = recordValuation(history, { propertyId: "p1", value: 400000 + month, asOf: new Date(Date.UTC(2022, month, 1)).toISOString() });
    }

    const mine = history.filter((r) => r.propertyId === "p1");

    expect(mine).toHaveLength(MAX_VALUATIONS_PER_PROPERTY);
    expect(mine[0].value).toBe(400003);
    expect(history.filter((r) => r.propertyId === "p2")).toEqual([other]);
  });
});

describe("previousValuation", () => {
  const history: ValuationHistory = [DECEMBER, JUNE, SEPTEMBER];

  test("is the latest valuation dated before the current one, whatever order they were stored in", () => {
    expect(previousValuation(history, "p1", DECEMBER.asOf)).toEqual(SEPTEMBER);
    expect(previousValuation(history, "p1", SEPTEMBER.asOf)).toEqual(JUNE);
  });

  test("is null on the first valuation, when nothing earlier exists", () => {
    expect(previousValuation(history, "p1", JUNE.asOf)).toBeNull();
    expect(previousValuation([], "p1", JUNE.asOf)).toBeNull();
  });

  test("is null for another property, for no property, and when the current valuation has no readable date", () => {
    expect(previousValuation(history, "p9", DECEMBER.asOf)).toBeNull();
    expect(previousValuation(history, null, DECEMBER.asOf)).toBeNull();
    expect(previousValuation(history, "p1", null)).toBeNull();
    expect(previousValuation(history, "p1", "soon")).toBeNull();
  });
});

describe("compareValuations", () => {
  test("reports a rise as an amount and a percentage of the previous value", () => {
    const comparison = compareValuations({ value: 441000, asOf: "2026-12-01" }, { value: 420000, asOf: "2026-06-01" });

    expect(comparison).toEqual({
      currentValue: 441000,
      previousValue: 420000,
      previousAsOf: "2026-06-01",
      changeAmount: 21000,
      changePercent: 5,
      direction: "up",
    });
  });

  test("reports a fall as a negative change", () => {
    const comparison = compareValuations({ value: 399000, asOf: null }, { value: 420000, asOf: null });

    expect(comparison?.changeAmount).toBe(-21000);
    expect(comparison?.changePercent).toBe(-5);
    expect(comparison?.direction).toBe("down");
    expect(comparison?.previousAsOf).toBeNull();
  });

  test("reports no change as unchanged", () => {
    expect(compareValuations({ value: 420000, asOf: null }, { value: 420000, asOf: null })?.direction).toBe("unchanged");
  });

  test("is null when there is no history, no current value, or a figure that is not a positive number", () => {
    expect(compareValuations({ value: 420000, asOf: "2026-12-01" }, null)).toBeNull();
    expect(compareValuations(null, { value: 420000, asOf: "2026-06-01" })).toBeNull();
    expect(compareValuations({ value: null, asOf: null }, { value: 420000, asOf: null })).toBeNull();
    expect(compareValuations({ value: 420000, asOf: null }, { value: null, asOf: null })).toBeNull();
    expect(compareValuations({ value: 420000, asOf: null }, { value: 0, asOf: null })).toBeNull();
    expect(compareValuations({ value: Number.NaN, asOf: null }, { value: 420000, asOf: null })).toBeNull();
  });
});

describe("valuationSeries", () => {
  test("holds one property's valuations, oldest first, and no other property's", () => {
    const history: ValuationHistory = [DECEMBER, { propertyId: "p2", value: 610000, asOf: "2026-07-01" }, JUNE, SEPTEMBER];

    expect(valuationSeries(history, "p1")).toEqual([
      { date: JUNE.asOf, value: JUNE.value },
      { date: SEPTEMBER.asOf, value: SEPTEMBER.value },
      { date: DECEMBER.asOf, value: DECEMBER.value },
    ]);
  });

  test("counts a run of equal values once, at its first date, and keeps a value that comes back later", () => {
    const history: ValuationHistory = [JUNE, { ...JUNE, asOf: "2026-06-04" }, SEPTEMBER, { ...JUNE, asOf: "2026-10-01" }];

    expect(valuationSeries(history, "p1").map((point) => point.date)).toEqual(["2026-06-01", "2026-09-01", "2026-10-01"]);
  });

  test("drops entries with an unreadable date or no usable value", () => {
    const history: ValuationHistory = [{ ...JUNE, asOf: "not a date" }, { ...JUNE, value: 0 }, SEPTEMBER];

    expect(valuationSeries(history, "p1")).toEqual([{ date: SEPTEMBER.asOf, value: SEPTEMBER.value }]);
  });

  test("is empty without a property", () => {
    expect(valuationSeries([JUNE], null)).toEqual([]);
  });
});

describe("valuation history storage", () => {
  test("survives a round trip through storage", () => {
    const storage = memoryStorage();
    const history = recordValuation(recordValuation([], JUNE), SEPTEMBER);

    const saved = writeValuationHistory(storage, history);

    expect(saved).toBe(true);
    expect(readValuationHistory(storage)).toEqual(history);
  });

  test("is empty when nothing has been stored", () => {
    expect(readValuationHistory(memoryStorage())).toEqual([]);
  });

  test("drops stored entries that are not well-formed valuations and keeps only the known fields", () => {
    const stored = [JUNE, { propertyId: "p1", value: "420000", asOf: "2026-07-01" }, null, 7, { ...SEPTEMBER, extra: "x" }, { value: 1, asOf: "2026-01-01" }];

    expect(parseValuationHistory(stored)).toEqual([JUNE, SEPTEMBER]);
    expect(parseValuationHistory({ not: "an array" })).toEqual([]);
    expect(parseValuationHistory(undefined)).toEqual([]);
  });

  test("starts with no history when the stored text is not valid JSON", () => {
    const storage = memoryStorage({ [VALUATION_HISTORY_STORAGE_KEY]: "{not json" });

    expect(readValuationHistory(storage)).toEqual([]);
  });

  test("reports failure instead of throwing when storage is blocked", () => {
    const blocked = {
      getItem: (): string | null => {
        throw new Error("blocked");
      },
      setItem: (): void => {
        throw new Error("blocked");
      },
    };

    expect(readValuationHistory(blocked)).toEqual([]);
    expect(writeValuationHistory(blocked, [JUNE])).toBe(false);
  });
});
