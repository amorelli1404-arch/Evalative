import { describe, expect, test } from "vitest";
import type { FindingTone, MarketFinding } from "./marketInterpretation";
import { farthestMiles, groupFindingsByArea, listingFacts } from "./marketOverview";

const finding = (key: MarketFinding["key"], tone: FindingTone): MarketFinding => ({ key, tone, title: key, meaning: "", evidence: "" });

describe("groupFindingsByArea", () => {
  test("keeps the state-wide price reading apart from the nearby ones", () => {
    const { nearby, state } = groupFindingsByArea([finding("supply", "neutral"), finding("prices", "neutral"), finding("pricing", "neutral")]);

    expect(nearby.map((item) => item.key)).toEqual(["supply", "pricing"]);
    expect(state?.key).toBe("prices");
  });

  test("puts the strongest nearby reading first and leaves the given list alone", () => {
    const given = [finding("supply", "neutral"), finding("pricing", "risk")];

    expect(groupFindingsByArea(given).nearby.map((item) => item.key)).toEqual(["pricing", "supply"]);
    expect(given.map((item) => item.key)).toEqual(["supply", "pricing"]);
  });

  test("has no state reading when the index had too little history", () => {
    expect(groupFindingsByArea([finding("supply", "caution")]).state).toBeNull();
  });
});

describe("farthestMiles", () => {
  test("is the largest reported distance", () => {
    expect(farthestMiles([0.3, null, 1.2, 0.9])).toBe(1.2);
  });

  test("is null when no listing reports a usable distance", () => {
    expect(farthestMiles([null, -1, Number.NaN])).toBeNull();
    expect(farthestMiles([])).toBeNull();
  });
});

describe("listingFacts", () => {
  test("lists what was reported in one fixed order", () => {
    expect(listingFacts({ bedrooms: 3, bathrooms: 2.5, sqft: 1570, daysOnMarket: 20 })).toEqual({ reported: ["3 bd", "2.5 ba", "1,570 sq ft", "listed 20 days"], missing: [] });
  });

  test("names what was not reported instead of guessing", () => {
    expect(listingFacts({ bedrooms: null, bathrooms: 2, sqft: null, daysOnMarket: null })).toEqual({ reported: ["2 ba"], missing: ["beds", "size", "time listed"] });
  });

  test("does not mention a fact the source never carries", () => {
    expect(listingFacts({ sqft: 1850, daysOnMarket: 18 })).toEqual({ reported: ["1,850 sq ft", "listed 18 days"], missing: [] });
  });

  test("reads a size of zero as not reported and one day in the singular", () => {
    expect(listingFacts({ bedrooms: 0, bathrooms: 1, sqft: 0, daysOnMarket: 1 })).toEqual({ reported: ["0 bd", "1 ba", "listed 1 day"], missing: ["size"] });
  });
});
