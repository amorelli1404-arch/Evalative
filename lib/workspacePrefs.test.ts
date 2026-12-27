import { describe, expect, test } from "vitest";
import { DEFAULT_PROPERTY_QUERY } from "./propertyQuery";
import { DEFAULT_PREFS, MAX_PINNED, MAX_SAVED_VIEWS, addSavedView, overStored, parsePrefs, saveViewError, togglePinned, type SavedPropertyView } from "./workspacePrefs";

test("pins toggle, ignore unknown views and stop at the limit", () => {
  expect(togglePinned(["rental"], "rental")).toEqual([]);
  expect(togglePinned([], "nope")).toEqual([]);
  const full = ["valuation", "cma", "financial", "rental", "compare", "simulator"];
  expect(full).toHaveLength(MAX_PINNED);
  expect(togglePinned(full, "clients")).toEqual(full);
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
  test("reads back what was stored, and leaves the role and layouts of an old record stored but unread", () => {
    const prefs = { ...DEFAULT_PREFS, pinned: ["rental"], isSidebarCollapsed: true, savedViews: [{ id: "1", name: "A", query: DEFAULT_PROPERTY_QUERY }] };
    const old = { role: "owner", layouts: { owner: { order: ["market"], hidden: [] } } };
    const stored = overStored(JSON.stringify(old), prefs);
    expect(parsePrefs(stored)).toEqual(prefs);
    expect(JSON.parse(stored)).toMatchObject(old);
  });
});
