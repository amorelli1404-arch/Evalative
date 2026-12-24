import { describe, expect, test } from "vitest";
import {
  EXISTING_TAB_KEYS,
  PROPERTIES_VIEW_KEY,
  WORKSPACE_SECTIONS,
  barSectionsFor,
  sectionsFor,
  WORKSPACE_VIEW_ALIASES,
  firstViewOfSection,
  isWorkspaceViewKey,
  resolveView,
  sectionByKey,
  sectionOfView,
  viewDirection,
  viewOf,
  groupViews,
} from "./workspaceNav";

const allViewKeys = (): string[] => WORKSPACE_SECTIONS.flatMap((section) => section.views.map((view) => view.key as string));

describe("WORKSPACE_SECTIONS", () => {
  test("has the sections in reading order", () => {
    const labels = WORKSPACE_SECTIONS.map((section) => section.label);

    expect(labels).toEqual(["Dashboard", "Clients", "Property analysis", "My Properties", "Market Insights", "Scenarios", "Reports"]);
  });

  test("lists Clients for an agency, or while it is open", () => {
    const keys = (role: "owner" | "agency", open: Parameters<typeof sectionsFor>[1]) => sectionsFor(role, open).map((section) => section.key);

    expect(keys("owner", "home")).not.toContain("clients");
    expect(keys("owner", "clients")).toContain("clients");
    expect(keys("agency", "home").slice(0, 3)).toEqual(["home", "clients", "overview"]);
  });

  test("never puts more than six in the bar of a phone", () => {
    expect(barSectionsFor("owner", "home").map((section) => section.key)).toContain("overview");
    (["owner", "agency"] as const).forEach((role) => WORKSPACE_SECTIONS.forEach((section) => expect(barSectionsFor(role, section.key)).toHaveLength(6)));
  });

  test("gives every section a unique key and at least one view", () => {
    const keys = WORKSPACE_SECTIONS.map((section) => section.key);

    expect(new Set(keys).size).toBe(keys.length);
    WORKSPACE_SECTIONS.forEach((section) => expect(section.views.length).toBeGreaterThan(0));
  });

  test("lists no view twice across sections", () => {
    const keys = allViewKeys();

    expect(new Set(keys).size).toBe(keys.length);
  });

  test("gives every view a label", () => {
    WORKSPACE_SECTIONS.forEach((section) => section.views.forEach((view) => expect(view.label.trim()).not.toBe("")));
  });

  test("keeps the two Max-only engines gated", () => {
    const maxOnly = WORKSPACE_SECTIONS.flatMap((section) => section.views.filter((view) => view.maxOnly).map((view) => view.key));

    expect(maxOnly.sort()).toEqual(["capital_decision", "micro_market"]);
  });
});

describe("existing tab keys", () => {
  test("each is a view exactly once or an alias, never both and never orphaned", () => {
    const viewKeys = allViewKeys();
    const aliasKeys = Object.keys(WORKSPACE_VIEW_ALIASES);

    EXISTING_TAB_KEYS.forEach((key) => {
      const asView = viewKeys.filter((viewKey) => viewKey === key).length;
      const asAlias = aliasKeys.filter((aliasKey) => aliasKey === key).length;

      expect({ key, places: asView + asAlias }).toEqual({ key, places: 1 });
    });
  });

  test("each resolves to a view inside exactly one section", () => {
    EXISTING_TAB_KEYS.forEach((key) => {
      const resolved = resolveView(key);
      const holders = WORKSPACE_SECTIONS.filter((section) => section.views.some((view) => view.key === resolved?.view));

      expect(holders).toHaveLength(1);
      expect(sectionOfView(key)).toBe(holders[0]);
    });
  });

  test("the table adds only the My Properties landing view to them", () => {
    const added = allViewKeys().filter((key) => EXISTING_TAB_KEYS.indexOf(key as never) === -1);

    expect(added).toEqual([PROPERTIES_VIEW_KEY]);
  });
});

describe("WORKSPACE_VIEW_ALIASES", () => {
  test("every alias points at a real view, with an anchor, and never at another alias", () => {
    const viewKeys = allViewKeys();

    Object.values(WORKSPACE_VIEW_ALIASES).forEach((alias) => {
      expect(viewKeys).toContain(alias.view);
      expect(alias.anchor).not.toBe("");
    });
  });

  test("keeps the three merged-view aliases where they were", () => {
    expect(resolveView("metrics")).toEqual({ view: "financial", anchor: "view-real-metrics" });
    expect(resolveView("dynamic_renovation")).toEqual({ view: "renovation", anchor: "view-cost-adjusted" });
    expect(resolveView("scenario")).toEqual({ view: "simulator", anchor: "view-what-if" });
  });

  test("opens the part a link names", () => {
    expect(resolveView("setbacks")).toEqual({ view: "simulator", anchor: "view-setbacks" });
    expect(resolveView("rental_comparables")).toEqual({ view: "rental", anchor: "view-rental-comparables" });
    expect(resolveView("rent_trend")).toEqual({ view: "rental", anchor: "view-rent-trend" });
    expect(resolveView("affordability")).toEqual({ view: "financial", anchor: "view-affordability" });
    expect(resolveView("saved_scenarios")).toEqual({ view: "simulator", anchor: "view-scenario-comparison" });
  });

  test("folds the portfolio into the My Properties landing view", () => {
    expect(resolveView("portfolio")).toEqual({ view: PROPERTIES_VIEW_KEY, anchor: "view-portfolio" });
  });
});

describe("resolveView", () => {
  test("returns a view unchanged with no anchor", () => {
    expect(resolveView("rental")).toEqual({ view: "rental", anchor: null });
  });

  test("is null for an unknown key, including object prototype names", () => {
    expect(resolveView("nonsense")).toBeNull();
    expect(resolveView("")).toBeNull();
    expect(resolveView("constructor")).toBeNull();
    expect(resolveView("toString")).toBeNull();
  });
});

describe("sectionOfView", () => {
  test("places the per-property analysis under My Properties", () => {
    ["properties", "valuation", "cma", "financial", "rental", "compare"].forEach((key) => {
      expect(sectionOfView(key)?.key).toBe("properties");
    });
  });

  test("places renovation and kitchen under Scenarios", () => {
    expect(sectionOfView("renovation")?.key).toBe("scenarios");
    expect(sectionOfView("kitchen")?.key).toBe("scenarios");
  });

  test("follows an alias to the section of its target view", () => {
    expect(sectionOfView("metrics")?.key).toBe("properties");
    expect(sectionOfView("portfolio")?.key).toBe("properties");
    expect(sectionOfView("scenario")?.key).toBe("scenarios");
  });

  test("is null for an unknown key", () => {
    expect(sectionOfView("nonsense")).toBeNull();
  });
});

describe("viewOf", () => {
  test("returns the entry of a view and of an alias's target", () => {
    expect(viewOf("micro_market")).toEqual({ key: "micro_market", label: "Mortgage rate changes", maxOnly: true });
    expect(viewOf("metrics")?.label).toBe("Investment");
  });

  test("is null for an unknown key", () => {
    expect(viewOf("nonsense")).toBeNull();
  });
});

describe("firstViewOfSection", () => {
  test("is the view each section opens on", () => {
    expect(firstViewOfSection("overview")).toBe("overview");
    expect(firstViewOfSection("properties")).toBe("properties");
    expect(firstViewOfSection("market")).toBe("market_intelligence");
    expect(firstViewOfSection("scenarios")).toBe("simulator");
    expect(firstViewOfSection("reports")).toBe("export");
  });

  test("never opens a section on a Max-only view", () => {
    WORKSPACE_SECTIONS.forEach((section) => expect(section.views[0].maxOnly).toBeFalsy());
  });

  test("is null for an unknown section, including the nine old section keys that no longer exist", () => {
    expect(firstViewOfSection("investment")).toBeNull();
    expect(firstViewOfSection("nonsense")).toBeNull();
    expect(sectionByKey("valuation")).toBeNull();
  });
});

describe("isWorkspaceViewKey", () => {
  test("accepts views and aliases", () => {
    expect(isWorkspaceViewKey("properties")).toBe(true);
    expect(isWorkspaceViewKey("alerts")).toBe(true);
    expect(isWorkspaceViewKey("portfolio")).toBe(true);
  });

  test("rejects anything else", () => {
    expect(isWorkspaceViewKey("")).toBe(false);
    expect(isWorkspaceViewKey("Overview")).toBe(false);
    expect(isWorkspaceViewKey("__proto__")).toBe(false);
    expect(isWorkspaceViewKey("hasOwnProperty")).toBe(false);
  });
});

describe("viewDirection", () => {
  test("follows the order of the views inside a section", () => {
    expect(viewDirection("valuation", "rental")).toBe("right");
    expect(viewDirection("rental", "valuation")).toBe("left");
  });

  test("has no side for another section, the same view or an unknown one", () => {
    expect(viewDirection("home", "valuation")).toBe("other");
    expect(viewDirection("rental", "rental")).toBe("other");
    expect(viewDirection("rental", "nowhere")).toBe("other");
  });
});

describe("groupViews", () => {
  const scenarios = WORKSPACE_SECTIONS.find((section) => section.key === "scenarios")!.views;

  test("puts the scenario and the renovation tools under a heading each, in their order", () => {
    const groups = groupViews(scenarios);
    expect(groups.map((group) => group.label)).toEqual(["Scenario tools", "Renovation tools", null]);
    expect(groups.flatMap((group) => group.views)).toEqual(scenarios);
  });

  test("leaves a section without groups as one list", () => {
    const properties = WORKSPACE_SECTIONS.find((section) => section.key === "properties")!.views;
    expect(groupViews(properties)).toEqual([{ label: null, views: properties }]);
    expect(groupViews([])).toEqual([]);
  });
});
