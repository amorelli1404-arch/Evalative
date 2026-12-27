import { describe, expect, test } from "vitest";
import { perHomePersonalKeys, profileKey } from "./personalSlots";
import { EMPTY_PROFILE, displayName, greeting, parseProfile, primaryFirst } from "./profile";

describe("parseProfile", () => {
  test("damaged storage gives an empty profile", () => {
    [null, "", "{", "[]", "4", "null"].forEach((raw) => expect(parseProfile(raw)).toEqual(EMPTY_PROFILE));
  });
  test("reads back what was stored", () => {
    const profile = { preferredName: "Ana", primaryPropertyId: "a" };
    expect(parseProfile(JSON.stringify(profile))).toEqual(profile);
  });
  test("a record from before keeps its name, and its other fields are left out", () => {
    const parsed = parseProfile(JSON.stringify({ preferredName: "  Jo \n Ann ", location: "Austin, TX", ownership: "own", objectives: ["rent", 3], onboarding: { status: "started", step: "property" } }));
    expect(parsed).toEqual({ ...EMPTY_PROFILE, preferredName: "Jo Ann" });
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
  });
});

test("the primary property comes first, and one since removed changes nothing", () => {
  const homes = [{ id: "a" }, { id: "b" }, { id: "c" }];
  expect(primaryFirst(homes, "c").map((home) => home.id)).toEqual(["c", "a", "b"]);
  expect(primaryFirst(homes, "gone")).toEqual(homes);
});

test("accounts and homes never share a key", () => {
  expect(profileKey("user_1")).not.toBe(profileKey(null));
  expect(new Set([...perHomePersonalKeys("a"), ...perHomePersonalKeys("b")]).size).toBe(perHomePersonalKeys("a").length * 2);
});
