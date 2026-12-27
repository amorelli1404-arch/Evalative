import { describe, expect, it } from "vitest";
import type { MarketRecord } from "./marketRecords";
import { marketSnapshot, shownMarket } from "./marketSnapshot";

const TODAY = "2026-12-27";
const sale = (soldOn: string, price: number, rest: Partial<MarketRecord> = {}): MarketRecord => ({
  id: `${soldOn}-${price}-${rest.area ?? ""}`, importId: "one", importedOn: TODAY, address: `${price} Test Street`, area: "Testville", kind: "sold", price, soldOn, sqft: 1000, daysOnMarket: 20, source: "Test MLS", ...rest,
});
const NOW = ["2026-07-01", "2026-08-01", "2026-09-01", "2026-10-01", "2026-12-27"].map((day, i) => sale(day, 400_000 + i * 10_000));
const BEFORE = ["2026-01-05", "2026-02-01", "2026-03-01", "2026-04-01", "2026-06-26"].map((day, i) => sale(day, 380_000 + i * 10_000, { daysOnMarket: 26 }));

describe("marketSnapshot", () => {
  it("compares with the equally long period right before, which shares no day with it", () => {
    const shown = marketSnapshot([...NOW, ...BEFORE], "Testville", 6, TODAY);
    expect([shown.from, shown.to, shown.beforeFrom, shown.beforeTo]).toEqual(["2026-06-27", "2026-12-27", "2025-12-26", "2026-06-26"]);
    expect(shown.price.now.value).toBe(420_000);
    expect(shown.price.before.value).toBe(400_000);
    expect(shown.price.percent).toBeCloseTo(5);
    expect(shown.days.difference).toBe(-6);
    expect(shown.sales).toEqual({ now: 5, before: 5, difference: 0 });
    expect(shown.sources).toEqual(["Test MLS"]);
  });

  it("shows no change when either period has too few sales", () => {
    const shown = marketSnapshot([...NOW, ...BEFORE.slice(1)], "Testville", 6, TODAY);
    expect(shown.price.now.value).toBe(420_000);
    expect([shown.price.percent, shown.price.difference, shown.sales.difference]).toEqual([null, null, null]);
  });

  it("does not compare the number of sales when the files leave part of a period out", () => {
    const late = BEFORE.map((record, i) => ({ ...record, soldOn: `2026-05-0${i + 1}` }));
    expect(marketSnapshot([...NOW, ...late], "Testville", 6, TODAY).sales.difference).toBeNull();
    // The sales stop in October. A list of homes for sale that came in today does not change that.
    const stopped = NOW.map((record, i) => ({ ...record, soldOn: `2026-10-0${i + 1}` }));
    const forSale = sale(TODAY, 450_000, { id: "for-sale", kind: "asking", soldOn: null });
    const shown = marketSnapshot([...stopped, ...BEFORE, forSale], "Testville", 6, TODAY);
    expect(shown.sales).toEqual({ now: 5, before: 5, difference: null });
    expect(shown.price.percent).toBeCloseTo(5);
  });
});

describe("shownMarket", () => {
  it("opens on the busiest area, keeps what was chosen, and has nothing to show without records", () => {
    const records = [...NOW, sale("2026-11-01", 500_000, { area: "Elsewhere" })];
    const nothingChosen = { area: null, months: null };
    expect(shownMarket(records, nothingChosen, TODAY)).toEqual({ area: "Testville", months: 6 });
    expect(shownMarket(records, { area: "Elsewhere", months: null }, TODAY)).toEqual({ area: "Elsewhere", months: 12 });
    expect(shownMarket(records, { area: "Gone", months: 3 }, TODAY)?.area).toBe("Testville");
    expect(shownMarket([], nothingChosen, TODAY)).toBeNull();
  });
});
