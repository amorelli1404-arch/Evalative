import { describe, expect, test } from "vitest";
import { formatAmountDraft, isDay, readAmount, readDay } from "./fieldInput";

describe("amounts and dates typed in", () => {
  test("reads the ways people write dollars, and an empty field as not entered", () => {
    expect(readAmount("$12,500")).toEqual({ ok: true, value: 12500 });
    expect(readAmount(" 12500.50 ")).toEqual({ ok: true, value: 12500.5 });
    expect(readAmount("0")).toEqual({ ok: true, value: 0 });
    expect(readAmount("")).toEqual({ ok: true, value: null });
  });

  test("refuses what is not a usable amount, with a reason", () => {
    ["-5", "12,50", "1e5", "about 900", "NaN", "Infinity", "100000001"].forEach((text) => expect(readAmount(text).ok).toBe(false));
  });

  test("shows an amount so that it reads back the same", () => {
    [0, 950, 12500.5, 1234567].forEach((value) => expect(readAmount(formatAmountDraft(value))).toEqual({ ok: true, value }));
    expect(formatAmountDraft(null)).toBe("");
  });

  test("accepts only real days in a sensible year", () => {
    expect(isDay("2028-02-29")).toBe(true);
    expect(isDay("2026-12-31")).toBe(true);
    ["2026-02-29", "2026-13-01", "0202-01-01", "2026-1-1", "2026-12-22T00:00:00Z", "", null].forEach((value) => expect(isDay(value)).toBe(false));
    expect(readDay("")).toEqual({ ok: true, value: null });
    expect(readDay("0002-01-01").ok).toBe(false);
  });
});
