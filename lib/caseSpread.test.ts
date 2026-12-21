import { describe, expect, test } from "vitest";
import { CASE_SPREAD_KEY, CASE_SPREAD_LIMITS, DEFAULT_CASE_SPREAD, isStandardSpread, parseCaseSpread, readCaseSpread, writeCaseSpread } from "./caseSpread";

const memoryStore = () => {
  const held = new Map<string, string>();
  return { getItem: (key: string) => held.get(key) ?? null, setItem: (key: string, value: string) => void held.set(key, value) };
};
const blockedStore = {
  getItem: (): string | null => { throw new Error("blocked"); },
  setItem: (): void => { throw new Error("blocked"); },
};

describe("parseCaseSpread", () => {
  test.each([null, "", "not json", "null", "[]", "7", "{}"])("falls back to the standard spread for %j", (raw) => {
    expect(parseCaseSpread(raw)).toEqual(DEFAULT_CASE_SPREAD);
  });

  test("keeps the good fields of a partly damaged value", () => {
    expect(parseCaseSpread('{"appreciationPoints":3,"rentPercent":"8"}')).toEqual({ ...DEFAULT_CASE_SPREAD, appreciationPoints: 3 });
  });

  test("falls back per field when a value is out of range", () => {
    expect(parseCaseSpread('{"appreciationPoints":-1,"rentPercent":900,"costPercent":12}')).toEqual({ ...DEFAULT_CASE_SPREAD, costPercent: 12 });
  });

  test("accepts zero, which is a real choice", () => {
    expect(parseCaseSpread('{"appreciationPoints":0,"rentPercent":0,"costPercent":0}')).toEqual({ appreciationPoints: 0, rentPercent: 0, costPercent: 0 });
  });

  test("ignores fields it does not know", () => {
    expect(parseCaseSpread('{"rentPercent":8,"other":1}')).toEqual({ ...DEFAULT_CASE_SPREAD, rentPercent: 8 });
  });
});

describe("reading and writing", () => {
  test("gives back what was written", () => {
    const store = memoryStore();
    const spread = { appreciationPoints: 2, rentPercent: 10, costPercent: 15 };
    expect(writeCaseSpread(store, spread)).toBe(true);
    expect(store.getItem(CASE_SPREAD_KEY)).not.toBeNull();
    expect(readCaseSpread(store)).toEqual(spread);
  });

  test("reports a refused write and reads the standard spread from blocked storage", () => {
    expect(writeCaseSpread(blockedStore, DEFAULT_CASE_SPREAD)).toBe(false);
    expect(readCaseSpread(blockedStore)).toEqual(DEFAULT_CASE_SPREAD);
  });
});

test("the standard spread is inside its own limits and recognised", () => {
  for (const key of ["appreciationPoints", "rentPercent", "costPercent"] as const) {
    expect(DEFAULT_CASE_SPREAD[key]).toBeGreaterThanOrEqual(CASE_SPREAD_LIMITS[key].min);
    expect(DEFAULT_CASE_SPREAD[key]).toBeLessThanOrEqual(CASE_SPREAD_LIMITS[key].max);
  }
  expect(isStandardSpread({ ...DEFAULT_CASE_SPREAD })).toBe(true);
  expect(isStandardSpread({ ...DEFAULT_CASE_SPREAD, rentPercent: 6 })).toBe(false);
});
