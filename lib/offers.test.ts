import { describe, expect, it } from "vitest";
import { DEFAULT_REPORT_PRICE_USD, formatPrice, reportPriceFrom } from "./offers";

describe("reportPriceFrom", () => {
  it("is $14.99 until another price is set", () => {
    expect(DEFAULT_REPORT_PRICE_USD).toBe(14.99);
    expect(reportPriceFrom(undefined)).toBe(14.99);
    expect(reportPriceFrom("  ")).toBe(14.99);
  });

  it("takes a whole price or one with cents", () => {
    expect(reportPriceFrom("39")).toBe(39);
    expect(reportPriceFrom(" 24.50 ")).toBe(24.5);
  });

  it("keeps the normal price when what is set cannot be a price", () => {
    for (const raw of ["$39", "free", "0", "-5", "1e3", "29.999", "100000", "NaN", "39 USD"]) expect(reportPriceFrom(raw), raw).toBe(14.99);
  });
});

describe("formatPrice", () => {
  it("shows cents only when there are any", () => {
    expect(formatPrice(29)).toBe("$29");
    expect(formatPrice(24.5)).toBe("$24.50");
    expect(formatPrice(DEFAULT_REPORT_PRICE_USD)).toBe("$14.99");
  });
});
