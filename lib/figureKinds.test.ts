import { describe, expect, it } from "vitest";
import { FIGURE_KINDS, FIGURE_KIND_ORDER, FIGURE_SOURCES, figureKindOf, workedOutKindOf } from "./figureKinds";

describe("the four kinds of figure", () => {
  it("each have a name of their own and are all explained", () => {
    expect([...FIGURE_KIND_ORDER].sort()).toEqual(Object.keys(FIGURE_KINDS).sort());
    expect(new Set(Object.values(FIGURE_KINDS).map((kind) => kind.label)).size).toBe(4);
  });

  it("an untouched figure is sample data on the sample home, and an estimate on any other", () => {
    expect(figureKindOf("model estimate", true)).toBe("sample");
    expect(figureKindOf("model estimate", false)).toBe("estimate");
  });

  it("a typed figure is the reader's own, and only synced data counts as external", () => {
    for (const isSample of [true, false]) {
      expect(figureKindOf("your assumption", isSample)).toBe("yours");
      expect(figureKindOf("market data", isSample)).toBe("external");
    }
  });

  it("a figure worked out from others is a sample only while all of them are, and never the reader's own", () => {
    expect(workedOutKindOf(["model estimate", "model estimate"], true)).toBe("sample");
    expect(workedOutKindOf(["model estimate", "your assumption"], true)).toBe("estimate");
    expect(workedOutKindOf(["your assumption"], false)).toBe("estimate");
    expect(workedOutKindOf(["model estimate"], false)).toBe("estimate");
  });
});

it("names where to look a figure up without giving a figure", () => {
  for (const { figure, where } of FIGURE_SOURCES) {
    expect(where, figure).toMatch(/\.$/);
    expect(where, figure).not.toMatch(/\$|\d+(\.\d+)?%|\u2014/);
  }
});
