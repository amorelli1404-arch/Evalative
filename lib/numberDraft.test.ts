import { describe, expect, test } from "vitest";
import { formatNumberDraft, isDraftOf, parseNumberDraft, readNumberDraft, settleNumberDraft, syncNumberDraft } from "./numberDraft";

describe("readNumberDraft", () => {
  test("reads nothing from an empty or half-typed draft", () => {
    // Arrange
    const halfTyped = ["", "   ", "-", ".", "-.", "1e", "12abc", "abc"];

    // Act
    const read = halfTyped.map(readNumberDraft);

    // Assert
    expect(read).toEqual(halfTyped.map(() => null));
  });

  test("reads whole, decimal, negative and trailing-point numbers", () => {
    expect(readNumberDraft("425000")).toBe(425000);
    expect(readNumberDraft(" 6.75 ")).toBe(6.75);
    expect(readNumberDraft("-3")).toBe(-3);
    expect(readNumberDraft("1.")).toBe(1);
    expect(readNumberDraft("0")).toBe(0);
  });

  test("does not read infinity as a number", () => {
    expect(readNumberDraft("Infinity")).toBeNull();
    expect(readNumberDraft("1e999")).toBeNull();
  });
});

describe("parseNumberDraft", () => {
  test("commits nothing when the field is cleared, so 0 never reaches the model", () => {
    expect(parseNumberDraft("", { min: 0 })).toBeNull();
  });

  test("commits a number inside the limits, including the limits themselves", () => {
    expect(parseNumberDraft("0", { min: 0 })).toBe(0);
    expect(parseNumberDraft("20", { min: 0, max: 100 })).toBe(20);
    expect(parseNumberDraft("100", { min: 0, max: 100 })).toBe(100);
    expect(parseNumberDraft("1.", { min: 1 })).toBe(1);
  });

  test("commits nothing for a number below the minimum, which may still be mid-typing", () => {
    expect(parseNumberDraft("5", { min: 10 })).toBeNull();
    expect(parseNumberDraft("0", { min: 1 })).toBeNull();
    expect(parseNumberDraft("-4", { min: 0 })).toBeNull();
  });

  test("commits nothing for a number above the maximum", () => {
    expect(parseNumberDraft("140", { min: 0, max: 100 })).toBeNull();
  });
});

describe("settleNumberDraft", () => {
  test("falls back to the committed value when the draft is not a number", () => {
    expect(settleNumberDraft("", { min: 0 }, 425000)).toBe(425000);
    expect(settleNumberDraft("-", { min: 0 }, 425000)).toBe(425000);
  });

  test("pulls an out-of-range number to the nearest limit", () => {
    expect(settleNumberDraft("5", { min: 10 }, 50)).toBe(10);
    expect(settleNumberDraft("140", { min: 0, max: 100 }, 20)).toBe(100);
  });

  test("keeps a number that is already inside the limits", () => {
    expect(settleNumberDraft("6.5", { min: 0, max: 15 }, 7)).toBe(6.5);
  });
});

describe("formatNumberDraft", () => {
  test("writes a number as plain digits and anything else as empty", () => {
    expect(formatNumberDraft(425000)).toBe("425000");
    expect(formatNumberDraft(6.75)).toBe("6.75");
    expect(formatNumberDraft(Number.NaN)).toBe("");
    expect(formatNumberDraft(Number.POSITIVE_INFINITY)).toBe("");
  });
});

describe("isDraftOf / syncNumberDraft", () => {
  test("recognises different spellings of the same number", () => {
    expect(isDraftOf("1.", 1)).toBe(true);
    expect(isDraftOf("1.0", 1)).toBe(true);
    expect(isDraftOf("01", 1)).toBe(true);
    expect(isDraftOf("", 0)).toBe(false);
    expect(isDraftOf("2", 1)).toBe(false);
  });

  test("leaves the text being typed alone when it already spells the value", () => {
    expect(syncNumberDraft("1.", 1)).toBe("1.");
  });

  test("replaces the draft when the value was changed from outside", () => {
    expect(syncNumberDraft("425000", 450000)).toBe("450000");
    expect(syncNumberDraft("", 450000)).toBe("450000");
  });
});
