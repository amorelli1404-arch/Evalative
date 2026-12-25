import { describe, expect, test } from "vitest";
import { perHomePersonalKeys, profileKey } from "./personalSlots";
import { EMPTY_PROFILE, OBJECTIVE_KEYS, displayName, greeting, layoutForObjectives, parseProfile, primaryFirst, workspaceTitle } from "./profile";
import { DEFAULT_LAYOUT, HOME_WIDGET_KEYS, visibleWidgets } from "./workspacePrefs";

describe("parseProfile", () => {
  test("damaged storage gives an empty profile", () => {
    [null, "", "{", "[]", "4", "null"].forEach((raw) => expect(parseProfile(raw)).toEqual(EMPTY_PROFILE));
  });
  test("reads back what was stored", () => {
    const profile = { ...EMPTY_PROFILE, preferredName: "Ana", location: "Austin, TX", ownership: "own" as const, objectives: ["sell" as const, "value" as const], onboarding: { status: "started" as const, step: "property" as const } };
    expect(parseProfile(JSON.stringify(profile))).toEqual(profile);
  });
  test("drops only the fields it cannot use", () => {
    const parsed = parseProfile(JSON.stringify({ preferredName: "  Jo \n Ann ", ownership: "toString", objectives: ["rent", "rent", "x", 3], onboarding: { status: "constructor", step: "property" } }));
    expect(parsed).toEqual({ ...EMPTY_PROFILE, preferredName: "Jo Ann", objectives: ["rent"] });
  });
});

describe("naming", () => {
  test("a typed full name wins, then the account's full name, then any single name", () => {
    const typed = (preferredName: string) => ({ ...EMPTY_PROFILE, preferredName });
    expect(displayName(typed("Mo Ali"), "Mohammed Ali Khan")).toBe("Mo Ali");
    expect(displayName(typed("Mo"), "Mohammed Ali")).toBe("Mohammed Ali");
    expect(displayName(typed("Mo"), "Mohammed")).toBe("Mo");
    expect(displayName(EMPTY_PROFILE, " Mohammed ")).toBe("Mohammed");
    expect(displayName(EMPTY_PROFILE, "  ")).toBeNull();
  });
  test("greets by the hour", () => {
    expect([4, 5, 11, 12, 17, 18].map((hour) => greeting(hour))).toEqual(["Good evening", "Good morning", "Good morning", "Good afternoon", "Good afternoon", "Good evening"]);
    expect(workspaceTitle(null)).toBe("Your Property Intelligence");
    expect(workspaceTitle("Mo")).toBe("Mo\u2019s Property Intelligence");
  });
});

describe("layoutForObjectives", () => {
  test("keeps every section exactly once and shows what the objective needs", () => {
    OBJECTIVE_KEYS.forEach((objective) => {
      const layout = layoutForObjectives([objective], "agency");
      expect([...layout.order].sort()).toEqual([...HOME_WIDGET_KEYS].sort());
      expect(visibleWidgets(layout)[0]).toBe(layout.order[0]);
    });
  });
  test("the first objective leads, and none leaves the default", () => {
    expect(layoutForObjectives(["improve", "manage"], "owner").order[0]).toBe("renovation");
    expect(layoutForObjectives([], "owner")).toBe(DEFAULT_LAYOUT.owner);
  });
});

test("the primary home comes first, and one since removed changes nothing", () => {
  const homes = [{ id: "a" }, { id: "b" }, { id: "c" }];
  expect(primaryFirst(homes, "c").map((home) => home.id)).toEqual(["c", "a", "b"]);
  expect(primaryFirst(homes, "gone")).toEqual(homes);
});

test("accounts and homes never share a key", () => {
  expect(profileKey("user_1")).not.toBe(profileKey(null));
  expect(new Set([...perHomePersonalKeys("a"), ...perHomePersonalKeys("b")]).size).toBe(perHomePersonalKeys("a").length * 2);
});
