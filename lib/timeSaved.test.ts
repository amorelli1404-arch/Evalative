import { describe, expect, it } from "vitest";
import { cleanEntry, needsCustomPrice, TIME_SAVED_START, timeSaved } from "./timeSaved";

describe("the savings example on the homepage", () => {
  it("starts at 10 hours and $500: five agents, four valuations each, 30 minutes, $50 an hour", () => {
    expect(timeSaved(TIME_SAVED_START)).toEqual({ hours: 10, value: 500 });
  });

  it("gives no result while a field is empty or 0", () => {
    expect(timeSaved({ ...TIME_SAVED_START, agents: "" })).toBeNull();
    expect(timeSaved({ ...TIME_SAVED_START, minutes: "0" })).toBeNull();
  });

  it("keeps a number with one decimal, up to the most a field takes", () => {
    expect(cleanEntry("agents", "1a2")).toBe("12");
    expect(cleanEntry("minutes", "9999")).toBe("120");
    expect(cleanEntry("minutes", "7.55")).toBe("7.5");
    expect(cleanEntry("rate", "")).toBe("");
  });

  it("does not compare the plan's price with a bigger agency's hours", () => {
    expect(needsCustomPrice(TIME_SAVED_START)).toBe(false);
    expect(needsCustomPrice({ ...TIME_SAVED_START, agents: "50" })).toBe(true);
  });
});
