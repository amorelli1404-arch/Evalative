import { describe, expect, test } from "vitest";
import { VERDICT_CAP_NOTE, VERDICT_LINE, VERDICT_WORD } from "./verdictCopy";

describe("verdict wording", () => {
  test("shows Buy, Investigate and Pass for the three ratings", () => {
    expect(VERDICT_WORD).toEqual({ buy: "Buy", hold: "Investigate", avoid: "Pass" });
  });

  test("every rating has a one-line reading", () => {
    Object.values(VERDICT_LINE).forEach((line) => expect(line.length).toBeGreaterThan(20));
  });

  test("the cap note uses the displayed words", () => {
    expect(VERDICT_CAP_NOTE).toBe("a Buy is capped at Investigate");
  });
});
