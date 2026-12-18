import { describe, expect, test } from "vitest";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import { assessProperty, findVerdictChanges, type ValuationBasis } from "./verdictSensitivity";

const SAMPLE_BASIS: ValuationBasis = { estimatedValue: 432215, confidence: null, isSampleData: true };
const REAL_BASIS: ValuationBasis = { estimatedValue: 432215, confidence: 0.9, isSampleData: false };

describe("assessProperty", () => {
  test("reproduces the workspace's verdict for the sample property", () => {
    const { assessment } = assessProperty(DEFAULT_ASSUMPTIONS, SAMPLE_BASIS);

    expect(assessment.rating).toBe("avoid");
    expect(assessment.score).toBe(36);
  });
});

describe("findVerdictChanges", () => {
  test("every improving threshold really does lift the verdict, and one step short of it does not", () => {
    const changes = findVerdictChanges(DEFAULT_ASSUMPTIONS, REAL_BASIS);
    const improving = changes.filter((c) => c.direction === "improves");

    expect(improving.map((c) => c.lever).sort()).toEqual(["price", "rate", "rent"]);
    for (const change of improving) {
      const key = change.lever === "price" ? "homeValue" : change.lever === "rent" ? "monthlyRent" : "interestRatePercent";
      const at = assessProperty({ ...DEFAULT_ASSUMPTIONS, [key]: change.thresholdValue }, REAL_BASIS).assessment;
      const justShort = assessProperty({ ...DEFAULT_ASSUMPTIONS, [key]: change.previousValue }, REAL_BASIS).assessment;

      expect(at.rating).toBe(change.resultingRating);
      expect(at.rating).not.toBe("avoid");
      expect(justShort.rating).toBe("avoid");
    }
  });

  test("improving means a lower price, a higher rent and a lower rate", () => {
    const improving = findVerdictChanges(DEFAULT_ASSUMPTIONS, REAL_BASIS).filter((c) => c.direction === "improves");
    const by = Object.fromEntries(improving.map((c) => [c.lever, c]));

    expect(by.price.thresholdValue).toBeLessThan(DEFAULT_ASSUMPTIONS.homeValue);
    expect(by.rent.thresholdValue).toBeGreaterThan(DEFAULT_ASSUMPTIONS.monthlyRent);
    expect(by.rate.thresholdValue).toBeLessThan(DEFAULT_ASSUMPTIONS.interestRatePercent);
  });

  test("an Avoid has nothing that weakens it further", () => {
    const changes = findVerdictChanges(DEFAULT_ASSUMPTIONS, REAL_BASIS);

    expect(changes.filter((c) => c.direction === "weakens")).toEqual([]);
  });

  test("a Buy lists what would weaken it and nothing that improves it", () => {
    const strong = { ...DEFAULT_ASSUMPTIONS, homeValue: 360000, monthlyRent: 3000 };
    expect(assessProperty(strong, REAL_BASIS).assessment.rating).toBe("buy");

    const changes = findVerdictChanges(strong, REAL_BASIS);

    expect(changes.filter((c) => c.direction === "improves")).toEqual([]);
    const weakening = changes.filter((c) => c.direction === "weakens");
    expect(weakening.length).toBeGreaterThan(0);
    for (const change of weakening) {
      expect(change.resultingRating).not.toBe("buy");
    }
    expect(weakening.find((c) => c.lever === "price")?.thresholdValue).toBeGreaterThan(strong.homeValue);
    expect(weakening.find((c) => c.lever === "rent")?.thresholdValue).toBeLessThan(strong.monthlyRent);
  });

  test("leaves a lever out when no move inside the search range changes the verdict", () => {
    const hopeless = { ...DEFAULT_ASSUMPTIONS, homeValue: 900000, monthlyRent: 1500 };

    const changes = findVerdictChanges(hopeless, REAL_BASIS);

    expect(changes.find((c) => c.lever === "rate")).toBeUndefined();
  });

  test("does not promise a Buy when thin valuation evidence caps the verdict at Hold", () => {
    const thin: ValuationBasis = { estimatedValue: 432215, confidence: 0.3, isSampleData: false };
    const strong = { ...DEFAULT_ASSUMPTIONS, homeValue: 300000, monthlyRent: 3200 };
    expect(assessProperty(strong, thin).assessment.rating).toBe("hold");

    const improving = findVerdictChanges(strong, thin).filter((c) => c.direction === "improves");

    expect(improving).toEqual([]);
  });
});
