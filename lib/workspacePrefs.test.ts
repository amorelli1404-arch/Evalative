import { describe, expect, test } from "vitest";
import { DEFAULT_PROPERTY_QUERY } from "./propertyQuery";
import {
  DEFAULT_LAYOUT, DEFAULT_PREFS, HOME_WIDGET_KEYS, MAX_PINNED, MAX_SAVED_VIEWS, addSavedView, moveWidget, normaliseLayout, parsePrefs, placeWidgets,
  saveViewError, showWidget, togglePinned, toggleWidget, visibleWidgets, type SavedPropertyView,
} from "./workspacePrefs";

describe("layouts", () => {
  test("each default lists every section exactly once", () => {
    Object.values(DEFAULT_LAYOUT).forEach((layout) => expect([...layout.order].sort()).toEqual([...HOME_WIDGET_KEYS].sort()));
  });
  test("a stored layout drops unknown and repeated sections and gains the missing ones", () => {
    const layout = normaliseLayout({ order: ["market", "nope", "market", "portfolio"], hidden: ["market", 3] }, "owner");
    expect(layout.order.slice(0, 2)).toEqual(["market", "portfolio"]);
    expect([...layout.order].sort()).toEqual([...HOME_WIDGET_KEYS].sort());
    expect(layout.hidden).toEqual(["market", "followUps", "clients"]);
  });
  test("moving stops at both ends and hiding is reversible", () => {
    const layout = DEFAULT_LAYOUT.owner;
    expect(moveWidget(layout, layout.order[0], -1)).toBe(layout);
    expect(moveWidget(layout, "properties", -1).order.slice(0, 2)).toEqual(["properties", "portfolio"]);
    expect(visibleWidgets(toggleWidget(layout, "market"))).not.toContain("market");
    expect(toggleWidget(toggleWidget(layout, "market"), "market")).toEqual(layout);
    expect(showWidget(toggleWidget(layout, "market"), "market")).toEqual(layout);
    expect(showWidget(layout, "market")).toBe(layout);
  });
});

test("half sections pair up, and one without a partner takes the full row", () => {
  const placed = placeWidgets(["attention", "updates", "market", "properties", "research"]);
  expect(placed.map((widget) => widget.isWide)).toEqual([false, false, true, true, true]);
});

test("pins toggle, ignore unknown views and stop at the limit", () => {
  expect(togglePinned(["rental"], "rental")).toEqual([]);
  expect(togglePinned([], "nope")).toEqual([]);
  const full = ["valuation", "cma", "financial", "rental", "compare", "simulator"];
  expect(full).toHaveLength(MAX_PINNED);
  expect(togglePinned(full, "kitchen")).toEqual(full);
});

describe("saved views", () => {
  const view = (name: string): SavedPropertyView => ({ id: name, name, query: DEFAULT_PROPERTY_QUERY });
  test("refuses a blank or taken name and a full list", () => {
    expect(saveViewError([], "  ")).toBe("name_missing");
    expect(saveViewError([view("Austin")], " austin ")).toBe("name_taken");
    expect(saveViewError(Array.from({ length: MAX_SAVED_VIEWS }, (_, i) => view(`v${i}`)), "new")).toBe("list_full");
  });
  test("tidies the name it keeps", () => expect(addSavedView([], "  My   view ", DEFAULT_PROPERTY_QUERY, "1")[0].name).toBe("My view"));
});

describe("parsePrefs", () => {
  test("damaged storage gives the defaults", () => {
    [null, "", "{", "[]", "4"].forEach((raw) => expect(parsePrefs(raw)).toEqual(DEFAULT_PREFS));
  });
  test("reads back what was stored", () => {
    const prefs = { ...DEFAULT_PREFS, role: "agency" as const, pinned: ["rental"], isSidebarCollapsed: true, savedViews: [{ id: "1", name: "A", query: DEFAULT_PROPERTY_QUERY }] };
    expect(parsePrefs(JSON.stringify(prefs))).toEqual(prefs);
  });
});
