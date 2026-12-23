import { describe, expect, it } from "vitest";
import { GUIDE_OPTIONS, GUIDE_SEEN_KEY, guideTarget, hasSeenGuide, markGuideSeen } from "./decisionGuide";
import { buildDecisionHref, decisionChoiceFromSearch } from "./viewUrl";
import { isWorkspaceViewKey, viewOf } from "./workspaceNav";

describe("the guided start", () => {
  it("offers the four decisions, and all of them together last", () => {
    expect(GUIDE_OPTIONS.map((option) => option.choice)).toEqual(["rent_vs_buy", "sell_vs_rent", "renovate_vs_sell", "refinance", "all"]);
  });

  it("opens the chosen decision itself on Max", () => {
    for (const option of GUIDE_OPTIONS) expect(guideTarget(option, "max")).toEqual({ view: "capital_decision", decision: option.choice });
  });

  it("opens a view Pro has for every decision but refinancing, and says that one needs Max", () => {
    for (const option of GUIDE_OPTIONS) {
      const { view } = guideTarget(option, "pro");
      expect(isWorkspaceViewKey(view)).toBe(true);
      expect(Boolean(viewOf(view)?.maxOnly), option.choice).toBe(option.choice === "refinance");
      expect(option.detail.pro.includes("Max plan"), option.choice).toBe(option.choice === "refinance");
    }
  });

  it("is shown until it has been answered once in this browser", () => {
    const kept = new Map<string, string>();
    const store = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
    expect(hasSeenGuide(store)).toBe(false);
    markGuideSeen(store);
    expect(hasSeenGuide(store)).toBe(true);
    expect([...kept.keys()]).toEqual([GUIDE_SEEN_KEY]);
  });

  it("asks, and does not fail, where the browser keeps nothing", () => {
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(hasSeenGuide(blocked)).toBe(false);
    expect(() => markGuideSeen(blocked)).not.toThrow();
  });
});

describe("the chosen decision in the address", () => {
  const at = (search: string) => ({ pathname: "/demo-dashboard-max", search, hash: "" });

  it("is written and read back, with the rest of the address kept", () => {
    for (const { choice } of GUIDE_OPTIONS) {
      const href = buildDecisionHref(at("?view=capital_decision&ref=a"), choice);
      expect(href).toBe(`/demo-dashboard-max?view=capital_decision&ref=a&decision=${choice}`);
      expect(decisionChoiceFromSearch(href.slice(href.indexOf("?")))).toBe(choice);
    }
  });

  it("can be taken out again", () => {
    expect(buildDecisionHref(at("?view=capital_decision&decision=refinance"), null)).toBe("/demo-dashboard-max?view=capital_decision");
    expect(buildDecisionHref(at("?decision=refinance"), null)).toBe("/demo-dashboard-max");
  });

  it("is left to the reader when it is missing or unknown", () => {
    for (const search of ["", "?decision=", "?decision=nonsense", "?decision=ALL"]) expect(decisionChoiceFromSearch(search)).toBeNull();
  });
});
