import { describe, expect, test } from "vitest";
import {
  EXISTING_TAB_KEYS,
  BAR_SECTIONS,
  PROPERTIES_VIEW_KEY,
  WORKSPACE_SECTIONS,
  WORKSPACE_VIEW_ALIASES,
  firstViewOfSection,
  isWorkspaceViewKey,
  resolveView,
  sectionByKey,
  sectionOfView,
  viewDirection,
  viewOf,
  groupViews,
  listedViews,
} from "./workspaceNav";

const allViewKeys = (): string[] => WORKSPACE_SECTIONS.flatMap((section) => section.views.map((view) => view.key as string));

describe("WORKSPACE_SECTIONS", () => {
  test("has the sections in reading order", () => {
    const labels = WORKSPACE_SECTIONS.map((section) => section.label);

    expect(labels).toEqual(["Dashboard", "Valuations", "Opportunities", "Market", "Pipeline", "Reports", "Assistant", "Deal Analyzer", "Settings", "Help"]);
  });

  test("puts the daily work, without tools, in the bar of a phone", () => {
    expect(BAR_SECTIONS.map((section) => section.key)).toEqual(["dashboard", "valuations", "opportunities", "market", "pipeline", "reports"]);
  });

  test("lists no seller tool in a menu: they are opened from inside a listing", () => {
    const listed = WORKSPACE_SECTIONS.flatMap((section) => listedViews(section).map((view) => view.key));
    expect(listed).not.toContain("capital_decision");
    expect(listed).not.toContain("renovation");
    WORKSPACE_SECTIONS.forEach((section) => expect(listedViews(section)[0]).toBe(section.views[0]));
  });

  test("lists agent profit for an owner only", () => {
    const reports = sectionByKey("reports")!;
    expect(listedViews(reports).map(({ key }) => key)).not.toContain("profit");
    expect(listedViews(reports, true).map(({ key }) => key)).toContain("profit");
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

  test("the table adds only the list of all properties to them", () => {
    const added = allViewKeys().filter((key) => EXISTING_TAB_KEYS.indexOf(key as never) === -1);

    expect(added).toEqual([PROPERTIES_VIEW_KEY]);
  });
});

describe("WORKSPACE_VIEW_ALIASES", () => {
  test("every alias points at a real view, never at another alias, and never has an empty anchor", () => {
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
    expect(resolveView("saved_scenarios")).toEqual({ view: "simulator", anchor: "view-scenario-comparison" });
  });

  test("folds the portfolio into the list of all properties", () => {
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
  test("places the listings, clients, properties and seller tools under Pipeline and the analysis under Deal Analyzer", () => {
    ["listings", "tasks", "clients", "properties", "capital_decision", "renovation"].forEach((key) => expect(sectionOfView(key)?.key).toBe("pipeline"));
    ["overview", "valuation", "cma", "financial", "rental", "simulator", "compare"].forEach((key) => expect(sectionOfView(key)?.key).toBe("deals"));
  });

  test("sends the buyer and question tools that are gone to a page that is there", () => {
    expect(resolveView("affordability")).toEqual({ view: "overview", anchor: null });
    expect(resolveView("advisor")).toEqual({ view: "overview", anchor: null });
    expect(resolveView("evaluate")).toEqual({ view: "capital_decision", anchor: null });
  });

  test("opens the work before listing for the two homeowner tools that are gone", () => {
    expect(resolveView("kitchen")).toEqual({ view: "renovation", anchor: null });
    expect(resolveView("projects")).toEqual({ view: "renovation", anchor: null });
  });

  test("follows an alias to the section of its target view", () => {
    ["metrics", "scenario"].forEach((key) => expect(sectionOfView(key)?.key).toBe("deals"));
    expect(sectionOfView("portfolio")?.key).toBe("pipeline");
  });

  test("is null for an unknown key", () => {
    expect(sectionOfView("nonsense")).toBeNull();
  });
});

describe("viewOf", () => {
  test("returns the entry of a view and of an alias's target", () => {
    expect(viewOf("micro_market")).toEqual({ key: "micro_market", label: "Mortgage rate changes" });
    expect(viewOf("metrics")?.label).toBe("Investment returns");
  });

  test("is null for an unknown key", () => {
    expect(viewOf("nonsense")).toBeNull();
  });
});

describe("firstViewOfSection", () => {
  test("is the view each section opens on", () => {
    expect(firstViewOfSection("dashboard")).toBe("home");
    expect(firstViewOfSection("pipeline")).toBe("listings");
    expect(firstViewOfSection("deals")).toBe("overview");
    expect(firstViewOfSection("market")).toBe("market_records");
    expect(firstViewOfSection("reports")).toBe("presentation");
  });

  test("is null for an unknown section, including old section keys that no longer exist", () => {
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
  test("puts tools of one group under a heading, in their order", () => {
    const views = [{ key: "a", label: "A" }, { key: "b", label: "B", group: "Tools" }, { key: "c", label: "C", group: "Tools" }] as never;
    const groups = groupViews(views);
    expect(groups.map((group) => group.label)).toEqual([null, "Tools"]);
    expect(groups.flatMap((group) => group.views)).toEqual(views);
  });

  test("leaves a section without groups as one list", () => {
    const market = WORKSPACE_SECTIONS.find((section) => section.key === "market")!.views;
    expect(groupViews(market)).toEqual([{ label: null, views: market }]);
    expect(groupViews([])).toEqual([]);
  });
});
