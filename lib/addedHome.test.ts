import { describe, expect, test } from "vitest";
import { afterAdding, isAnswerAbout } from "./addedHome";

describe("a home that was just added", () => {
  test("opens by itself", () => {
    expect(afterAdding("new", null, null)).toBe("open");
    expect(afterAdding("new", "old", "old")).toBe("open");
  });

  test("is only read again when it is the one already open, so its similar homes stay", () => {
    expect(afterAdding("same", "same", "same")).toBe("reload");
    expect(afterAdding("same", null, "same")).toBe("reload");
  });

  test("does not take the reader off a home they opened while they waited", () => {
    expect(afterAdding("new", null, "other")).toBe("leave");
    expect(afterAdding("new", "old", null)).toBe("leave");
  });
});

describe("the answers about one home", () => {
  const isAboutA = isAnswerAbout("a");

  test("are its value, rent, measures, report and history", () => {
    ["market-data", "market-intelligence", "valuation-report", "decision-journal"].forEach((name) => expect(isAboutA([`properties:${name}`, "a"])).toBe(true));
    expect(isAboutA(["properties:investment-metrics", "a", 20])).toBe(true);
  });

  test("are not another home's, the lists, or the home itself", () => {
    expect(isAboutA(["properties:market-data", "b"])).toBe(false);
    expect(isAboutA(["properties:detail", "a"])).toBe(false);
    expect(isAboutA(["notifications:list", "a"])).toBe(false);
    ["properties", "portfolio", undefined, null].forEach((key) => expect(isAboutA(key)).toBe(false));
  });
});
