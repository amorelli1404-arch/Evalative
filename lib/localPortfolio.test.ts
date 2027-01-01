import { describe, expect, it } from "vitest";
import {
  LOCAL_STATUS,
  MAX_AGENCY_PROPERTIES,
  MAX_LOCAL_PROPERTIES,
  addLocalProperty,
  isLocalId,
  localRow,
  localTotals,
  matchesSaved,
  localPortfolioKey,
  readLocalProperties,
  removeLocalProperty,
  saveError,
  saveErrorText,
  updateLocalProperty,
  writeLocalProperties,
  type LocalProperty,
} from "./localPortfolio";
import { DEFAULT_ASSUMPTIONS, calculateFinancing, calculateInvestmentScenario, toFinancingInputs, toInvestmentScenarioInputs, type PropertyAssumptions } from "./premiumTypes";
import { leadCounts, rankProperties } from "./propertyComparison";

const NOW = new Date("2026-12-21T20:00:00Z");
const A: PropertyAssumptions = { ...DEFAULT_ASSUMPTIONS };
const B: PropertyAssumptions = { ...DEFAULT_ASSUMPTIONS, homeValue: 250000, monthlyRent: 2300, livingAreaSqft: 1200 };

function list(): LocalProperty[] {
  const one = addLocalProperty([], { name: "12 Oak St", location: "Austin, TX", assumptions: A }, NOW, "a");
  return addLocalProperty(one, { name: "9 Elm Ave", assumptions: B }, NOW, "b");
}

describe("the list", () => {
  it("adds with a local id, tidy text and its own copy of the figures", () => {
    const figures = { ...A };
    const [saved] = addLocalProperty([], { name: "  12   Oak St ", location: " Austin,  TX ", assumptions: figures }, NOW, "x1");
    expect(saved).toEqual({ id: "local-x1", name: "12 Oak St", location: "Austin, TX", assumptions: A, savedAt: "2026-12-21T20:00:00.000Z" });
    figures.homeValue = 1;
    expect(saved.assumptions.homeValue).toBe(425000);
    expect(isLocalId(saved.id)).toBe(true);
    expect(isLocalId("3f2c…")).toBe(false);
    expect(isLocalId(null)).toBe(false);
  });

  it("refuses an empty name, a repeated name and a full list", () => {
    expect(saveError([], "   ")).toBe("name_missing");
    expect(saveError(list(), "12 oak st")).toBe("name_taken");
    const full = Array.from({ length: MAX_LOCAL_PROPERTIES }, (_, i) => i).reduce<LocalProperty[]>((all, i) => addLocalProperty(all, { name: `Home ${i}`, assumptions: A }, NOW, `${i}`), []);
    expect(full).toHaveLength(MAX_LOCAL_PROPERTIES);
    expect(saveError(full, "One more")).toBe("list_full");
    expect(addLocalProperty(full, { name: "One more", assumptions: A }, NOW, "z")).toHaveLength(MAX_LOCAL_PROPERTIES);
    expect(saveError(list(), "A new one")).toBeNull();
    // An agency has room for more of them than one browser.
    expect(saveError(full, "One more", MAX_AGENCY_PROPERTIES)).toBeNull();
    expect(saveErrorText("list_full", MAX_AGENCY_PROPERTIES)).toContain("up to 10,000");
  });

  it("updates one property's figures and removes one", () => {
    const later = new Date("2026-12-22T09:00:00Z");
    const updated = updateLocalProperty(list(), "local-b", { ...B, monthlyRent: 2500 }, later);
    expect(updated[1].assumptions.monthlyRent).toBe(2500);
    expect(updated[1].savedAt).toBe("2026-12-22T09:00:00.000Z");
    expect(updated[0]).toEqual(list()[0]);
    expect(removeLocalProperty(list(), "local-a").map((p) => p.id)).toEqual(["local-b"]);
  });

  it("knows when the workspace still shows exactly what was saved", () => {
    expect(matchesSaved(list()[0], { ...A })).toBe(true);
    expect(matchesSaved(list()[0], { ...A, monthlyRent: 2401 })).toBe(false);
  });
});

describe("figures", () => {
  it("a row shows exactly what the workspace calculators give for those figures", () => {
    const row = localRow(list()[0]);
    const financing = calculateFinancing(toFinancingInputs(A));
    const scenario = calculateInvestmentScenario(toInvestmentScenarioInputs(A));
    expect(row.value).toBe(425000);
    expect(row.loanBalance).toBe(340000);
    expect(row.equity).toBe(85000);
    expect(row.monthlyCashFlow).toBe(financing.monthlyRentalYield);
    expect(row.cashOnCashPercent).toBe(scenario.cashOnCashReturnPercent);
    expect(row.grossYieldPercent).toBeCloseTo((2400 * 12 / 425000) * 100, 6);
    expect(row.valuePerSqft).toBeCloseTo(425000 / 1900, 6);
    expect(row.capitalRequired).toBe(85000);
    expect(row.status).toBe(LOCAL_STATUS);
    expect(row.address).toBe("12 Oak St");
  });

  it("a missing price or rent stays empty, never zero", () => {
    const row = localRow({ ...list()[0], assumptions: { ...A, homeValue: 0, monthlyRent: 0, livingAreaSqft: 0 } });
    expect(row).toMatchObject({ value: null, valuePerSqft: null, sqft: null, monthlyRent: null, grossYieldPercent: null, monthlyCashFlow: null, equity: null, capRatePercent: null });
  });

  it("totals add up and derive yield and loan-to-value from the totals", () => {
    const rows = list().map(localRow);
    const totals = localTotals(rows);
    expect(totals.count).toBe(2);
    expect(totals.totalValue).toBe(675000);
    expect(totals.totalLoans).toBe(540000);
    expect(totals.totalEquity).toBe(135000);
    expect(totals.monthlyRent).toBe(4700);
    expect(totals.monthlyCashFlow).toBeCloseTo((rows[0].monthlyCashFlow as number) + (rows[1].monthlyCashFlow as number), 6);
    expect(totals.grossYieldPercent).toBeCloseTo((4700 * 12 / 675000) * 100, 6);
    expect(totals.loanToValuePercent).toBeCloseTo(80, 6);
    expect(totals.negativeCashFlowCount).toBe(rows.filter((r) => (r.monthlyCashFlow as number) < 0).length);
  });

  it("an empty list totals to nothing without dividing by zero", () => {
    expect(localTotals([])).toMatchObject({ count: 0, totalValue: 0, grossYieldPercent: null, loanToValuePercent: null, negativeCashFlowCount: 0 });
  });

  it("works with the shared ranking rules", () => {
    const rows = list().map(localRow);
    expect(rankProperties(rows, "grossYieldPercent")[0].id).toBe("local-b");
    expect(rankProperties(rows, "value")[0].id).toBe("local-a");
    expect(leadCounts(rows)[0].metrics.length).toBeGreaterThan(0);
  });
});

describe("storage", () => {
  function memory(initial: Record<string, string> = {}) {
    const data = { ...initial };
    return { getItem: (k: string) => (k in data ? data[k] : null), setItem: (k: string, v: string) => { data[k] = v; } };
  }

  it("round-trips", () => {
    const store = memory();
    expect(writeLocalProperties(store, null, list())).toBe(true);
    expect(readLocalProperties(store, null)).toEqual(list());
  });

  it("drops damaged rows, foreign ids and duplicates, and fills missing figures with defaults", () => {
    const raw = JSON.stringify([
      { id: "local-a", name: "Good", assumptions: { homeValue: 300000, monthlyRent: "x" }, savedAt: "not a date" },
      { id: "local-a", name: "Duplicate", assumptions: {} },
      { id: "3f2c-real-id", name: "Not local", assumptions: {} },
      { id: "local-c", name: "   ", assumptions: {} },
      { id: "local-d", name: "No figures" },
      "junk",
    ]);
    const read = readLocalProperties(memory({ [localPortfolioKey(null)]: raw }), null);
    expect(read).toHaveLength(1);
    expect(read[0]).toMatchObject({ id: "local-a", name: "Good", location: "", savedAt: "1970-01-01T00:00:00.000Z" });
    expect(read[0].assumptions).toEqual({ ...DEFAULT_ASSUMPTIONS, homeValue: 300000 });
  });

  it("reads nothing from unusable storage", () => {
    expect(readLocalProperties(memory(), null)).toEqual([]);
    expect(readLocalProperties(memory({ [localPortfolioKey(null)]: "{oops" }), null)).toEqual([]);
    expect(readLocalProperties(memory({ [localPortfolioKey(null)]: "{}" }), null)).toEqual([]);
    const blocked = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
    expect(readLocalProperties(blocked, null)).toEqual([]);
    expect(writeLocalProperties(blocked, null, list())).toBe(false);
  });
});
