import { describe, expect, test } from "vitest";
import { WORKSPACE_ANCHORS, WORKSPACE_SECTIONS } from "./workspaceNav";
import { DECISION_PARAM, VIEW_PARAM, buildViewHref, buildViewSearch, decisionFromSearch, hasViewParam, viewFromSearch, sellerChoiceFromSearch } from "./viewUrl";

describe("viewFromSearch", () => {
  test("opens the Dashboard when the query string names no view", () => {
    expect(viewFromSearch("")).toEqual({ view: "home", anchor: null });
    expect(viewFromSearch("?utm_source=mail")).toEqual({ view: "home", anchor: null });
  });

  test("reads every view the navigation lists", () => {
    // Arrange
    const keys = WORKSPACE_SECTIONS.flatMap((section) => section.views.map((view) => view.key));

    // Act + Assert
    keys.forEach((key) => expect(viewFromSearch(`?${VIEW_PARAM}=${key}`)).toEqual({ view: key, anchor: null }));
  });

  test("follows an old key to the view that now holds it, with its anchor", () => {
    expect(viewFromSearch("?view=metrics")).toEqual({ view: "financial", anchor: WORKSPACE_ANCHORS.metrics });
  });

  test("opens both seller answers for an old link to buying or refinancing", () => {
    for (const id of ["rent_vs_buy", "refinance", "all", "nonsense"]) expect(sellerChoiceFromSearch(`?view=capital_decision&decision=${id}`), id).toBe("all");
    expect(sellerChoiceFromSearch("?view=capital_decision&decision=sell_vs_rent")).toBe("sell_vs_rent");
    expect(viewFromSearch("?view=affordability").view).toBe("overview");
  });

  test("falls back to home for an unknown, empty or hostile value", () => {
    expect(viewFromSearch("?view=nonsense").view).toBe("home");
    expect(viewFromSearch("?view=").view).toBe("home");
    expect(viewFromSearch("?view=__proto__").view).toBe("home");
    expect(viewFromSearch("?view=constructor").view).toBe("home");
    expect(viewFromSearch("?view=%3Cscript%3E").view).toBe("home");
  });

  test("accepts a query string with or without its question mark and ignores other parameters", () => {
    expect(viewFromSearch("view=valuation").view).toBe("valuation");
    expect(viewFromSearch("?ref=a&view=rental&x=1").view).toBe("rental");
    expect(viewFromSearch("?view=%20cma%20").view).toBe("cma");
  });
});

describe("decisionFromSearch", () => {
  test("reads each of the four decisions beside the view", () => {
    for (const id of ["rent_vs_buy", "sell_vs_rent", "renovate_vs_sell", "refinance"]) {
      expect(decisionFromSearch(`?view=capital_decision&${DECISION_PARAM}=${id}`)).toBe(id);
    }
  });

  test("is null for a missing, empty, unknown or hostile value", () => {
    for (const search of ["", "?view=capital_decision", "?decision=", "?decision=nonsense", "?decision=__proto__", "?decision=constructor"]) {
      expect(decisionFromSearch(search), search).toBeNull();
    }
  });

  test("stays in the address when another view opens", () => {
    expect(buildViewSearch("?view=capital_decision&decision=refinance", "rental")).toBe("?view=rental&decision=refinance");
  });
});

describe("hasViewParam", () => {
  test("is true only when the parameter is present", () => {
    expect(hasViewParam("?view=whatever")).toBe(true);
    expect(hasViewParam("?other=1")).toBe(false);
    expect(hasViewParam("")).toBe(false);
  });
});

describe("buildViewSearch", () => {
  test("writes the view and keeps the other parameters", () => {
    expect(buildViewSearch("", "valuation")).toBe("?view=valuation");
    expect(buildViewSearch("?ref=mail", "valuation")).toBe("?ref=mail&view=valuation");
    expect(buildViewSearch("?view=cma&ref=mail", "rental")).toBe("?view=rental&ref=mail");
  });

  test("writes home as no parameter", () => {
    expect(buildViewSearch("?view=cma", "home")).toBe("");
    expect(buildViewSearch("?view=cma&ref=mail", "home")).toBe("?ref=mail");
  });

  test("writes an old key as the view that holds it, and drops an unknown one", () => {
    expect(buildViewSearch("", "scenario")).toBe("?view=simulator");
    expect(buildViewSearch("?view=cma", "nonsense")).toBe("");
  });

  test("round-trips with viewFromSearch", () => {
    expect(viewFromSearch(buildViewSearch("?a=1", "market_intelligence")).view).toBe("market_intelligence");
  });
});

describe("buildViewHref", () => {
  test("keeps the path and the fragment around the new query string", () => {
    // Arrange
    const current = { pathname: "/demo-dashboard-max", search: "?view=cma", hash: "#top" };

    // Act
    const href = buildViewHref(current, "export");

    // Assert
    expect(href).toBe("/demo-dashboard-max?view=export#top");
    expect(current).toEqual({ pathname: "/demo-dashboard-max", search: "?view=cma", hash: "#top" });
  });

  test("is the bare path for home", () => {
    expect(buildViewHref({ pathname: "/dashboard", search: "?view=cma", hash: "" }, "home")).toBe("/dashboard");
  });

  test("opens a view on the decision given, forgets the last one with null, and otherwise leaves it alone", () => {
    const refinancing = { pathname: "/dashboard", search: "?view=capital_decision&decision=refinance&ref=mail", hash: "" };
    expect(buildViewHref(refinancing, "capital_decision", undefined, "all")).toBe("/dashboard?view=capital_decision&decision=all&ref=mail");
    expect(buildViewHref(refinancing, "capital_decision", undefined, null)).toBe("/dashboard?view=capital_decision&ref=mail");
    expect(buildViewHref(refinancing, "overview", undefined, null)).toBe("/dashboard?view=overview&ref=mail");
    expect(buildViewHref(refinancing, "capital_decision")).toBe("/dashboard?view=capital_decision&decision=refinance&ref=mail");
  });
});

describe("a page that opens on another view than home", () => {
  const opening = "capital_decision";

  test("opens it for a missing, empty or unknown value, and any other view by its name", () => {
    for (const search of ["", "?ref=mail", "?view=", "?view=nonsense", "?view=__proto__"]) {
      expect(viewFromSearch(search, opening), search).toEqual({ view: opening, anchor: null });
    }
    expect(viewFromSearch("?view=home", opening).view).toBe("home");
    expect(viewFromSearch("?view=metrics", opening).view).toBe("financial");
  });

  test("names home in the address, and leaves out only the view it opens on", () => {
    const at = (search: string) => ({ pathname: "/dashboard", search, hash: "" });
    expect(buildViewHref(at(""), "home", opening)).toBe("/dashboard?view=home");
    expect(buildViewHref(at("?view=home&decision=refinance"), opening, opening)).toBe("/dashboard?decision=refinance");
  });

  test("a reload shows the view that was open", () => {
    for (const view of ["home", "rental", opening]) {
      expect(viewFromSearch(buildViewSearch("", view, opening), opening).view).toBe(view);
    }
  });
});
