import { describe, expect, it } from "vitest";
import { toConfidenceFraction, toConfidencePercent } from "./confidenceScale";

describe("toConfidenceFraction", () => {
  it("keeps a 0-1 fraction as it is", () => {
    expect(toConfidenceFraction(0.82)).toBe(0.82);
    expect(toConfidenceFraction(1)).toBe(1);
    expect(toConfidenceFraction(0)).toBe(0);
  });

  it("reads a value above 1 as a percentage", () => {
    expect(toConfidenceFraction(82)).toBeCloseTo(0.82, 10);
  });

  it("clamps out-of-range values instead of printing nonsense", () => {
    expect(toConfidenceFraction(-0.2)).toBe(0);
    expect(toConfidenceFraction(250)).toBe(1);
  });

  it("returns null for a missing or non-numeric value", () => {
    expect(toConfidenceFraction(null)).toBeNull();
    expect(toConfidenceFraction(undefined)).toBeNull();
    expect(toConfidenceFraction(Number.NaN)).toBeNull();
    expect(toConfidenceFraction(Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe("toConfidencePercent", () => {
  it("turns the backend's fraction into a whole-number percentage", () => {
    expect(toConfidencePercent(0.82)).toBe(82);
    expect(toConfidencePercent(0.826)).toBe(83);
  });

  it("gives the same percentage whichever scale the value arrived on", () => {
    expect(toConfidencePercent(82)).toBe(toConfidencePercent(0.82));
  });

  it("returns null when there is no confidence", () => {
    expect(toConfidencePercent(null)).toBeNull();
  });
});
