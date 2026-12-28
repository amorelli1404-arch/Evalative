import { describe, expect, test } from "vitest";
import { writeAssumptions } from "../assumptionStorage";
import { MONTHLY_REPORTS_KEY } from "../personalSlots";
import { DEFAULT_ASSUMPTIONS } from "../premiumTypes";
import { customProject, writePlan } from "../renovationPlan";
import { addScenario, computeScenarioOutcome, writeScenarios } from "../scenarioCompare";
import { captureMonthlyReport } from "./capture";
import { readMonthlyReports } from "./store";
import { INTELLIGENCE, MARKET_DATA, VALUATION_REPORT, accountRecord, blockedStore, captureInput, ownHome, withOwnHomes, type TestStore } from "./testSupport";

const DEC = new Date(2026, 11, 14, 12);
const JAN = new Date(2027, 0, 3, 12);
const homesIn = (store: TestStore, index = 0) => readMonthlyReports(store)[index].homes;
const FACTS = { propertyId: "a", marketData: MARKET_DATA, report: VALUATION_REPORT, intelligence: INTELLIGENCE };

describe("what is recorded for a home kept in this browser", () => {
  test("its price is one the user entered, never an estimate", () => {
    const { store, records } = withOwnHomes([ownHome("1")]);

    expect(captureMonthlyReport(store, captureInput(records), DEC)).toBe("saved");

    expect(homesIn(store)[0]).toMatchObject({ value: { amount: 300000, basis: "entered", asOf: null }, monthlyRent: 2000, equity: 60000, startingFigures: [], comparables: null, market: null });
  });

  test("starting figures, and everything resting on them, are left out", () => {
    const { store, records } = withOwnHomes([ownHome("1", { homeValue: DEFAULT_ASSUMPTIONS.homeValue, monthlyRent: DEFAULT_ASSUMPTIONS.monthlyRent })]);

    captureMonthlyReport(store, captureInput(records), DEC);

    const [home] = homesIn(store);
    expect(home).toMatchObject({ value: null, monthlyRent: null, equity: null, monthlyCashFlow: null, startingFigures: ["price", "rent"] });
    expect(home.advice).toEqual({ isAssessed: false, opportunities: [], nextStep: "Enter this property's price and rent. Both are still the model's starting figures, so the update leaves them out." });
    expect(store.data[MONTHLY_REPORTS_KEY]).not.toContain("425000");
  });

  test("a price of its own is kept while a starting rent is not", () => {
    const { store, records } = withOwnHomes([ownHome("1", { monthlyRent: DEFAULT_ASSUMPTIONS.monthlyRent })]);

    captureMonthlyReport(store, captureInput(records), DEC);

    expect(homesIn(store)[0]).toMatchObject({ value: { amount: 300000 }, equity: 60000, monthlyRent: null, monthlyCashFlow: null, startingFigures: ["rent"] });
    expect(homesIn(store)[0].advice?.nextStep).toContain("Enter this property's rent.");
  });

  test("a starting figure the user typed is reported like any other", () => {
    const { store, records } = withOwnHomes([ownHome("1", { monthlyRent: DEFAULT_ASSUMPTIONS.monthlyRent })]);

    captureMonthlyReport(store, captureInput(records.map((record) => ({ ...record, confirmed: ["monthlyRent"] as const }))), DEC);

    expect(homesIn(store)[0]).toMatchObject({ monthlyRent: DEFAULT_ASSUMPTIONS.monthlyRent, startingFigures: [] });
  });

  test("market data of another home is never attached to it", () => {
    const { store, records } = withOwnHomes([ownHome("1")]);

    captureMonthlyReport(store, captureInput(records, { connected: { ...FACTS, propertyId: records[0].id } }), DEC);

    expect(homesIn(store)[0]).toMatchObject({ comparables: null, market: null, rental: null, mortgageRate: null });
  });
});

describe("saved work", () => {
  test("scenarios carry the calculator's own outcome, and one on starting figures is counted but left out", () => {
    const { store, records } = withOwnHomes([ownHome("1")]);
    const assumptions = { ...DEFAULT_ASSUMPTIONS, homeValue: 280000, monthlyRent: 2100 };
    writeScenarios(store, "local-1", addScenario(addScenario([], "Lower offer", assumptions), "Untouched", DEFAULT_ASSUMPTIONS));

    captureMonthlyReport(store, captureInput(records), DEC);

    const outcome = computeScenarioOutcome(assumptions);
    expect(homesIn(store)[0].scenarios).toEqual([{ name: "Lower offer", monthlyCashFlow: outcome.monthlyCashFlow, cashInvested: outcome.totalCashInvested, netProfit: outcome.projectedOutcome, holdingYears: 7 }]);
    expect(homesIn(store)[0].omittedScenarios).toBe(1);
  });

  test("a plan of the user's own is summarised; an untouched one is not", () => {
    const { store, records } = withOwnHomes([ownHome("1"), ownHome("2")]);
    writePlan(store, "local-1", [{ ...customProject("p", "Deck"), cost: 10000, valueAdded: 30000 }]);

    captureMonthlyReport(store, captureInput(records), DEC);

    const [first, second] = homesIn(store);
    expect(first.plan).toMatchObject({ projectCount: 1, cost: 10000, valueAdded: 30000, usesNationalAverages: false });
    expect(first.advice?.opportunities.map((entry) => entry.title)).toContainEqual(expect.stringContaining("The renovation plan could leave"));
    expect(second.plan).toBeNull();
  });

  test("a plan's gain is not given while the price is a starting one", () => {
    const { store, records } = withOwnHomes([ownHome("1", { homeValue: DEFAULT_ASSUMPTIONS.homeValue })]);
    writePlan(store, "local-1", [{ ...customProject("p", "Deck"), cost: 10000, valueAdded: 30000 }]);

    captureMonthlyReport(store, captureInput(records), DEC);

    expect(homesIn(store)[0].plan).toMatchObject({ cost: 10000, netGain: null });
    expect(homesIn(store)[0].advice?.opportunities).toEqual([]);
  });
});

describe("account homes", () => {
  test("the open one gets market facts with their sources and dates, nearest listing first", () => {
    const { store } = withOwnHomes([]);

    captureMonthlyReport(store, captureInput([accountRecord("a"), accountRecord("b")], { connected: FACTS }), DEC);

    const [open, other] = homesIn(store);
    expect(open.value).toEqual({ amount: 391000, basis: "estimate", asOf: "2026-12-10" });
    expect(open.comparables).toMatchObject({ asOf: "2026-12-10", total: 2, source: "RentCast valuation response" });
    expect(open.comparables?.rows.map((row) => row.address)).toEqual(["2 Comp St", "1 Comp St"]);
    expect(open.market).toMatchObject({ zipCode: "78704", month: "2026-11-01", source: "Market data: Realtor.com Economic Research" });
    expect(open.rental).toEqual({ estimate: { monthlyRent: 2150, asOf: "2026-12-05" }, listings: { count: 2, medianRent: 2200, lowRent: 2000, highRent: 2400 }, source: "RentCast" });
    expect(open.mortgageRate).toMatchObject({ percent: 6.21, weekEnding: "2026-12-17" });
    expect(other).toMatchObject({ comparables: null, market: null, rental: null, advice: null });
  });

  test("no verdict advice is given while the rent is still the starting one", () => {
    const { store } = withOwnHomes([]);
    writeAssumptions(store, "a", { ...DEFAULT_ASSUMPTIONS, homeValue: 391000 });

    captureMonthlyReport(store, captureInput([accountRecord("a")], { connected: FACTS }), DEC);

    expect(homesIn(store)[0].advice).toEqual({ isAssessed: false, opportunities: [], nextStep: expect.stringContaining("Enter the rent for this property.") });
  });

  test("advice comes from the assessment once the figures are the user's", () => {
    const { store } = withOwnHomes([]);
    writeAssumptions(store, "a", { ...DEFAULT_ASSUMPTIONS, homeValue: 391000, monthlyRent: 1900 });

    captureMonthlyReport(store, captureInput([accountRecord("a")], { connected: FACTS }), DEC);

    expect(homesIn(store)[0].advice?.nextStep).toBeTruthy();
    expect(homesIn(store)[0].advice?.opportunities.length).toBeGreaterThan(0);
  });

  test("market facts recorded earlier this month stay when another home is open", () => {
    const { store } = withOwnHomes([]);
    captureMonthlyReport(store, captureInput([accountRecord("a")], { connected: FACTS }), DEC);

    expect(captureMonthlyReport(store, captureInput([accountRecord("a")]), DEC)).toBe("unchanged");

    expect(homesIn(store)[0].market).not.toBeNull();
  });
});

describe("when it writes", () => {
  test("only when something changed", () => {
    const { store, records } = withOwnHomes([ownHome("1")]);
    captureMonthlyReport(store, captureInput(records), DEC);
    const { writes } = store;

    expect(captureMonthlyReport(store, captureInput(records), new Date(2026, 11, 20))).toBe("unchanged");
    expect(store.writes).toBe(writes);
    expect(readMonthlyReports(store)[0].updatedAt).toBe(DEC.toISOString());
  });

  test("not while the stored homes are not listed yet", () => {
    const { store } = withOwnHomes([ownHome("1")]);

    expect(captureMonthlyReport(store, captureInput([]), DEC)).toBe("waiting");
    expect(readMonthlyReports(store)).toEqual([]);
  });

  test("not for a workspace with no home of the user's", () => {
    const { store } = withOwnHomes([]);

    expect(captureMonthlyReport(store, captureInput([]), DEC)).toBe("unchanged");
    expect(store.data[MONTHLY_REPORTS_KEY]).toBeUndefined();
  });

  test("a new month starts its own report and leaves the last one as it was", () => {
    const { store, records } = withOwnHomes([ownHome("1")]);
    captureMonthlyReport(store, captureInput(records), DEC);
    const december = readMonthlyReports(store)[0];
    const changed = withOwnHomes([ownHome("1", { homeValue: 320000 })]);
    store.data = { ...store.data, ...changed.store.data };

    captureMonthlyReport(store, captureInput(changed.records), JAN);

    const reports = readMonthlyReports(store);
    expect(reports.map((report) => report.month)).toEqual(["2026-12", "2027-01"]);
    expect(reports[0]).toEqual(december);
    expect(reports[1].homes[0].value?.amount).toBe(320000);
  });

  test("account homes stay in the month when the account cannot be read", () => {
    const { store, records } = withOwnHomes([ownHome("1")]);
    captureMonthlyReport(store, captureInput([accountRecord("a"), ...records]), DEC);

    captureMonthlyReport(store, captureInput([accountRecord("a", { value: null }), ...records], { isAccountComplete: false }), DEC);

    expect(homesIn(store).find((home) => home.id === "a")?.value?.amount).toBe(391000);
  });

  test("blocked storage is reported, not thrown", () => {
    expect(captureMonthlyReport(blockedStore, captureInput([accountRecord("a")]), DEC)).toBe("refused");
  });
});
