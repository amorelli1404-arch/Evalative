import { describe, expect, it } from "vitest";
import { setupSteps } from "./setupSteps";

const doneOf = (marketRecords: number, listings: number, valuations: number) => setupSteps({ marketRecords, listings, valuations }).map(({ key, isDone }) => [key, isDone]);

describe("setupSteps", () => {
  it("goes from the sales to a listing to a valuation, none of them done in an empty workspace", () => {
    expect(doneOf(0, 0, 0)).toEqual([["sales", false], ["listing", false], ["valuation", false]]);
  });

  it("ticks what the agency already has, in any order", () => {
    expect(doneOf(0, 2, 0)).toEqual([["sales", false], ["listing", true], ["valuation", false]]);
    expect(doneOf(40, 0, 1)).toEqual([["sales", true], ["listing", false], ["valuation", true]]);
  });
});
