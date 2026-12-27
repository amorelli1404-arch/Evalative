import { describe, expect, it } from "vitest";
import { GUIDE_OPTIONS, GUIDE_SEEN_KEY, hasSeenGuide } from "./decisionGuide";
import { buildDecisionHref, decisionChoiceFromSearch, type DecisionChoice } from "./viewUrl";

describe("the four decisions and the former opening question", () => {
  it("names the four decisions, in the order the tour shows them", () => {
    expect(GUIDE_OPTIONS.map((option) => option.choice)).toEqual(["rent_vs_buy", "sell_vs_rent", "renovate_vs_sell", "refinance"]);
  });

  it("knows a browser that answered it", () => {
    expect(hasSeenGuide({ getItem: () => null })).toBe(false);
    expect(hasSeenGuide({ getItem: (key: string) => (key === GUIDE_SEEN_KEY ? "1" : null) })).toBe(true);
  });

  it("does not fail where the browser keeps nothing", () => {
    expect(hasSeenGuide({ getItem: () => { throw new Error("blocked"); } })).toBe(false);
  });
});

describe("the chosen decision in the address", () => {
  const at = (search: string) => ({ pathname: "/demo-dashboard-max", search, hash: "" });

  it("is written and read back, with the rest of the address kept", () => {
    const choices: DecisionChoice[] = [...GUIDE_OPTIONS.map((option) => option.choice), "all"];
    for (const choice of choices) {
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
