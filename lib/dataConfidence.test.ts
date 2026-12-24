import { describe, expect, test } from "vitest";
import { assessDataConfidence, daysBetween, type DataConfidenceInput } from "./dataConfidence";

const STRONG: DataConfidenceInput = {
  isSampleData: false, usingRealAvm: true, avmConfidence: 0.86, comparableCount: 6, valuationAsOf: "2026-12-10", today: "2026-12-20",
  hasEnteredPrice: true, hasKnownArea: true, hasCheckedRent: true,
};

const ratingOf = (input: DataConfidenceInput, id: string) => assessDataConfidence(input).measures.filter((measure) => measure.id === id)[0].rating;

describe("daysBetween", () => {
  test("counts whole days", () => {
    expect(daysBetween("2026-12-10", "2026-12-20")).toBe(10);
  });

  test("is null for a missing, unreadable or future date", () => {
    expect(daysBetween(null, "2026-12-20")).toBeNull();
    expect(daysBetween("soon", "2026-12-20")).toBeNull();
    expect(daysBetween("2027-01-01", "2026-12-20")).toBeNull();
  });
});

describe("assessDataConfidence", () => {
  test("is High when every measure is good", () => {
    const result = assessDataConfidence(STRONG);

    expect(result.level).toBe("high");
    expect(result.measuredCount).toBe(5);
    expect(result.measures.every((measure) => measure.rating === "good")).toBe(true);
  });

  test("labels sample data as sample whatever the measures say", () => {
    expect(assessDataConfidence({ ...STRONG, isSampleData: true }).level).toBe("sample");
  });

  test("an estimate implied from a few similar homes, with unchecked inputs, is Low", () => {
    const result = assessDataConfidence({ ...STRONG, usingRealAvm: false, avmConfidence: null, comparableCount: 2, valuationAsOf: null, hasEnteredPrice: false, hasCheckedRent: false });

    expect(result.level).toBe("low");
    expect(result.measuredCount).toBe(3);
  });

  test("mixed evidence is Medium", () => {
    expect(assessDataConfidence({ ...STRONG, avmConfidence: 0.6, comparableCount: 3, valuationAsOf: "2026-10-15", hasCheckedRent: false }).level).toBe("medium");
  });

  test("rates model confidence on the verdict's own 80% and 50% bands", () => {
    expect(ratingOf({ ...STRONG, avmConfidence: 0.8 }, "model")).toBe("good");
    expect(ratingOf({ ...STRONG, avmConfidence: 0.5 }, "model")).toBe("fair");
    expect(ratingOf({ ...STRONG, avmConfidence: 0.49 }, "model")).toBe("poor");
  });

  test("reports a measure that cannot be made as unknown, not as poor", () => {
    expect(ratingOf({ ...STRONG, avmConfidence: null }, "model")).toBe("unknown");
    expect(ratingOf({ ...STRONG, valuationAsOf: null }, "recency")).toBe("unknown");
    expect(ratingOf({ ...STRONG, comparableCount: null }, "comparables")).toBe("unknown");
  });

  test("rates the valuation's age at 30 and 90 days", () => {
    expect(ratingOf({ ...STRONG, valuationAsOf: "2026-11-20" }, "recency")).toBe("good");
    expect(ratingOf({ ...STRONG, valuationAsOf: "2026-09-21" }, "recency")).toBe("fair");
    expect(ratingOf({ ...STRONG, valuationAsOf: "2026-09-20" }, "recency")).toBe("poor");
  });

  test("no valuation and no similar homes is a poor source", () => {
    expect(ratingOf({ ...STRONG, usingRealAvm: false, comparableCount: 0 }, "source")).toBe("poor");
  });
});
