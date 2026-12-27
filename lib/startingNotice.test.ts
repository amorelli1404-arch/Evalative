import { describe, expect, it } from "vitest";
import { startingFiguresIn } from "./enteredFigures";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import { startingNotice } from "./startingNotice";

const UNTOUCHED = { starting: startingFiguresIn(DEFAULT_ASSUMPTIONS), assumptions: DEFAULT_ASSUMPTIONS, isBalanceTyped: false };

describe("the notice above an answer on starting figures", () => {
  it("names both figures nobody entered, and what to do", () => {
    for (const decision of ["rent_vs_buy", "sell_vs_rent", "all"] as const) {
      expect(startingNotice({ ...UNTOUCHED, decision })).toEqual({
        title: "This answer is not about this property yet.",
        text: "It uses a starting value of $425,000 and a starting rent of $2,400 a month. Enter the real figures to see the answer.",
      });
    }
  });

  it("names only the figure that is still missing", () => {
    const priced = { ...DEFAULT_ASSUMPTIONS, homeValue: 610000 };
    const text = startingNotice({ decision: "sell_vs_rent", starting: startingFiguresIn(priced), assumptions: priced, isBalanceTyped: false })?.text;
    expect(text).toBe("It uses a starting rent of $2,400 a month. Enter the real figures to see the answer.");
  });

  it("does not ask for a rent where none is used", () => {
    expect(startingNotice({ ...UNTOUCHED, decision: "renovate_vs_sell" })?.text).not.toContain("rent of");
    const priced = { ...DEFAULT_ASSUMPTIONS, homeValue: 610000 };
    expect(startingNotice({ decision: "renovate_vs_sell", starting: startingFiguresIn(priced), assumptions: priced, isBalanceTyped: false })).toBeNull();
  });

  it("asks a refinancer for the balance, until they typed it", () => {
    expect(startingNotice({ ...UNTOUCHED, decision: "refinance" })?.text).toContain("mortgage statement");
    expect(startingNotice({ ...UNTOUCHED, decision: "refinance", isBalanceTyped: true })).toBeNull();
  });

  it("is quiet when nothing is a starting figure, and for one that was emptied", () => {
    expect(startingNotice({ ...UNTOUCHED, decision: "all", starting: [] })).toBeNull();
    const empty = { ...DEFAULT_ASSUMPTIONS, homeValue: 0, monthlyRent: 0 };
    expect(startingNotice({ decision: "all", starting: startingFiguresIn(empty), assumptions: empty, isBalanceTyped: false })).toBeNull();
  });
});
