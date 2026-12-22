import { describe, expect, test } from "vitest";
import {
  DEFAULT_ASSUMPTIONS,
  calculateInvestmentScenario,
  toFinancingInputs,
  toInvestmentScenarioInputs,
  type PropertyAssumptions,
} from "./premiumTypes";
import { projectHolding } from "./holdingProjection";
import { assessProperty } from "./verdictSensitivity";
import { calculateYieldMetrics } from "./workspaceAnalytics";
import {
  ASSUMPTION_KEYS,
  ASSUMPTION_LABEL,
  LIVE_SCENARIO_ID,
  MAX_SCENARIOS,
  MAX_SCENARIO_NAME_LENGTH,
  NO_FIGURE,
  SAMPLE_SCENARIO_SLOT,
  SCENARIO_ERROR_COPY,
  SCENARIOS_STORAGE_KEY,
  formatAssumption,
  readScenarios,
  writeScenarios,
  SCENARIO_METRICS,
  addScenario,
  buildScenarioComparison,
  classifyAssumption,
  classifyAssumptions,
  computeScenarioOutcome,
  diffAssumptions,
  diffScenarios,
  formatMetricDelta,
  formatMetricValue,
  nextScenarioId,
  parseSavedScenarios,
  removeScenario,
  renameScenario,
  scenarioAddError,
  scenarioNameError,
  scenarioStorageSlot,
  stressToAssumptions,
  type NamedScenario,
  type ScenarioOutcome,
} from "./scenarioCompare";

const BASE: PropertyAssumptions = { ...DEFAULT_ASSUMPTIONS, vacancyPercent: 5, managementPercent: 8, closingCostPercent: 3, renovationBudget: 15000 };
const withChange = (over: Partial<PropertyAssumptions>): PropertyAssumptions => ({ ...BASE, ...over });
const byKey = (diffs: ReturnType<typeof diffScenarios>, key: keyof ScenarioOutcome) => diffs.filter((d) => d.key === key)[0];

describe("computeScenarioOutcome", () => {
  test("returns exactly the figures the existing investment engine reports", () => {
    const engine = calculateInvestmentScenario(toInvestmentScenarioInputs(BASE));

    const outcome = computeScenarioOutcome(BASE);

    expect(outcome.monthlyCashFlow).toBe(engine.monthlyCashFlow);
    expect(outcome.totalCashInvested).toBe(engine.totalCashInvested);
    expect(outcome.expectedAnnualReturnPercent).toBe(engine.cashOnCashReturnPercent);
    expect(outcome.equityAtEndOfHold).toBe(engine.totalEquityAtExit);
    expect(outcome.projectedOutcome).toBe(engine.netProfit);
    expect(outcome.totalReturnPercent).toBe(engine.roiPercent);
    expect(outcome.breakevenYears).toBe(engine.breakevenYears);
  });

  test("agrees with the workspace's own assessment chain and the holding projection", () => {
    const assessed = assessProperty(BASE, { estimatedValue: null, confidence: null, isSampleData: true });
    const lastYear = projectHolding(toInvestmentScenarioInputs(BASE)).slice(-1)[0];

    const outcome = computeScenarioOutcome(BASE);

    expect(outcome.grossYieldPercent).toBe(assessed.yields.grossYieldPercent);
    expect(outcome.dscr).toBe(assessed.yields.dscr);
    expect(outcome.totalCashInvested).toBe(assessed.acquisition.totalCapitalRequired);
    expect(outcome.equityAtEndOfHold).toBe(lastYear.equity);
    expect(outcome.projectedOutcome).toBe(lastYear.netIfSold);
  });

  test("reports no payback period when rent never covers the costs", () => {
    const outcome = computeScenarioOutcome(withChange({ monthlyRent: 0 }));

    expect(outcome.monthlyCashFlow).toBeLessThan(0);
    expect(outcome.breakevenYears).toBeNull();
  });

  test("reports no debt coverage for a cash purchase", () => {
    const cash = withChange({ downPaymentPercent: 100 });

    expect(computeScenarioOutcome(cash).dscr).toBeNull();
    expect(calculateYieldMetrics(toFinancingInputs(cash)).dscr).toBeNull();
  });

  test("does not change the assumptions it is given", () => {
    const frozen = Object.freeze({ ...BASE });

    expect(() => computeScenarioOutcome(frozen)).not.toThrow();
  });
});

describe("diffScenarios", () => {
  test("covers every metric, headline figures first", () => {
    const diffs = diffScenarios(computeScenarioOutcome(BASE), computeScenarioOutcome(BASE));

    expect(diffs.map((d) => d.key)).toEqual(SCENARIO_METRICS.map((m) => m.key));
    expect(diffs.filter((d) => d.isHeadline).map((d) => d.key)).toEqual([
      "monthlyCashFlow",
      "totalCashInvested",
      "expectedAnnualReturnPercent",
      "equityAtEndOfHold",
      "projectedOutcome",
    ]);
  });

  test("reports identical scenarios as unchanged with no better or worse", () => {
    const diffs = diffScenarios(computeScenarioOutcome(BASE), computeScenarioOutcome(BASE));

    expect(diffs.every((d) => d.direction === "same" && d.isBetter === null)).toBe(true);
  });

  test("marks higher rent as a better monthly cash flow by exactly the engine's difference", () => {
    const base = computeScenarioOutcome(BASE);
    const other = computeScenarioOutcome(withChange({ monthlyRent: BASE.monthlyRent + 300 }));

    const diff = byKey(diffScenarios(base, other), "monthlyCashFlow");

    expect(diff.delta).toBe(other.monthlyCashFlow - base.monthlyCashFlow);
    expect(diff.direction).toBe("up");
    expect(diff.isBetter).toBe(true);
  });

  test("marks more cash invested as up but not better", () => {
    const diffs = diffScenarios(computeScenarioOutcome(BASE), computeScenarioOutcome(withChange({ downPaymentPercent: 30 })));

    const diff = byKey(diffs, "totalCashInvested");

    expect(diff.higherIsBetter).toBe(false);
    expect(diff.direction).toBe("up");
    expect(diff.isBetter).toBe(false);
  });

  test("gives no delta and no judgment when one side has no figure", () => {
    const base = computeScenarioOutcome(withChange({ downPaymentPercent: 100 }));
    const other = computeScenarioOutcome(withChange({ monthlyRent: 0, downPaymentPercent: 100 }));

    const payback = byKey(diffScenarios(base, other), "breakevenYears");
    const coverage = byKey(diffScenarios(base, other), "dscr");

    expect(payback).toMatchObject({ other: null, delta: null, direction: "unknown", isBetter: null });
    expect(coverage).toMatchObject({ base: null, other: null, delta: null, direction: "same", isBetter: null });
  });
});

describe("diffAssumptions", () => {
  test("lists only the inputs that differ, with labels", () => {
    const diffs = diffAssumptions(BASE, withChange({ downPaymentPercent: 30, renovationBudget: 40000 }));

    expect(diffs).toEqual([
      { key: "downPaymentPercent", label: ASSUMPTION_LABEL.downPaymentPercent, from: 20, to: 30 },
      { key: "renovationBudget", label: ASSUMPTION_LABEL.renovationBudget, from: 15000, to: 40000 },
    ]);
  });

  test("is empty for identical assumptions", () => {
    expect(diffAssumptions(BASE, { ...BASE })).toEqual([]);
  });

  test("has a label for every assumption", () => {
    expect(ASSUMPTION_KEYS.every((key) => ASSUMPTION_LABEL[key].length > 0)).toBe(true);
    expect(ASSUMPTION_KEYS).toHaveLength(Object.keys(DEFAULT_ASSUMPTIONS).length);
  });
});

describe("buildScenarioComparison", () => {
  test("puts the live model first and compares each saved scenario against it", () => {
    const saved = addScenario([], "Bigger deposit", withChange({ downPaymentPercent: 30 }));

    const columns = buildScenarioComparison(BASE, saved);

    expect(columns.map((c) => c.id)).toEqual([LIVE_SCENARIO_ID, "scenario-1"]);
    expect(columns[0].diffs).toEqual([]);
    expect(columns[0].outcome).toEqual(computeScenarioOutcome(BASE));
    expect(columns[1].changedInputs.map((d) => d.key)).toEqual(["downPaymentPercent"]);
    expect(columns[1].diffs).toHaveLength(SCENARIO_METRICS.length);
  });

  test("never shows more saved scenarios than the limit", () => {
    const tooMany: NamedScenario[] = [1, 2, 3, 4, 5].map((n) => ({ id: `scenario-${n}`, name: `S${n}`, assumptions: BASE }));

    expect(buildScenarioComparison(BASE, tooMany)).toHaveLength(MAX_SCENARIOS + 1);
  });
});

describe("classifyAssumption", () => {
  const synced = { isSynced: true, marketValue: 512000, marketRatePercent: 6.82, livingAreaSqft: 2140 };
  const notConnected = { isSynced: false, marketValue: null, marketRatePercent: null, livingAreaSqft: null };

  test("is market data while the value still equals the synced figure", () => {
    expect(classifyAssumption("homeValue", 512000, synced)).toBe("market data");
    expect(classifyAssumption("interestRatePercent", 6.82, synced)).toBe("market data");
    expect(classifyAssumption("livingAreaSqft", 2140, synced)).toBe("market data");
  });

  test("becomes your assumption once the user moves it off the synced figure", () => {
    expect(classifyAssumption("homeValue", 495000, synced)).toBe("your assumption");
  });

  test("is a model estimate while it still equals the model's starting figure", () => {
    expect(classifyAssumption("annualInsurance", DEFAULT_ASSUMPTIONS.annualInsurance, synced)).toBe("model estimate");
    expect(classifyAssumption("homeValue", DEFAULT_ASSUMPTIONS.homeValue, notConnected)).toBe("model estimate");
  });

  test("never calls anything market data without a synced property, even if figures are supplied", () => {
    const demo = { ...synced, isSynced: false };

    expect(classifyAssumption("homeValue", 512000, demo)).toBe("your assumption");
  });

  test("never calls a field market data when the synced figure is missing", () => {
    expect(classifyAssumption("homeValue", 512000, { ...synced, marketValue: null })).toBe("your assumption");
    expect(classifyAssumption("monthlyRent", 2400, synced)).toBe("model estimate");
  });

  test("classifies every assumption at once", () => {
    const result = classifyAssumptions({ ...DEFAULT_ASSUMPTIONS, homeValue: 512000, monthlyRent: 2900 }, synced);

    expect(Object.keys(result)).toHaveLength(ASSUMPTION_KEYS.length);
    expect(result.homeValue).toBe("market data");
    expect(result.monthlyRent).toBe("your assumption");
    expect(result.loanTermYears).toBe("model estimate");
  });
});

describe("saved scenario list", () => {
  test("adds a trimmed, named snapshot without changing the original list", () => {
    const empty: NamedScenario[] = [];

    const next = addScenario(empty, "  Bigger   deposit ", BASE);

    expect(empty).toEqual([]);
    expect(next).toEqual([{ id: "scenario-1", name: "Bigger deposit", assumptions: BASE }]);
  });

  test("snapshots the assumptions so later edits to the live object do not leak in", () => {
    const live = { ...BASE };

    const [saved] = addScenario([], "Snapshot", live);
    live.monthlyRent = 9999;

    expect(saved.assumptions.monthlyRent).toBe(BASE.monthlyRent);
  });

  test("refuses an empty, over-long or duplicate name and says why", () => {
    const list = addScenario([], "Base", BASE);

    expect(scenarioAddError(list, "   ")).toBe("empty");
    expect(scenarioAddError(list, "x".repeat(MAX_SCENARIO_NAME_LENGTH + 1))).toBe("too_long");
    expect(scenarioAddError(list, "base")).toBe("duplicate");
    expect(addScenario(list, "base", BASE)).toEqual(list);
    expect(addScenario(list, "base", BASE)).not.toBe(list);
  });

  test("stops at the limit with a visible reason", () => {
    const full = ["A", "B", "C"].reduce((list, name) => addScenario(list, name, BASE), [] as NamedScenario[]);

    expect(full).toHaveLength(MAX_SCENARIOS);
    expect(scenarioAddError(full, "D")).toBe("limit");
    expect(addScenario(full, "D", BASE)).toHaveLength(MAX_SCENARIOS);
    expect(SCENARIO_ERROR_COPY.limit).toContain(String(MAX_SCENARIOS));
  });

  test("gives a new scenario an id no remaining scenario uses", () => {
    const list = removeScenario(addScenario(addScenario([], "A", BASE), "B", BASE), "scenario-1");

    expect(nextScenarioId(list)).toBe("scenario-3");
    expect(nextScenarioId([])).toBe("scenario-1");
  });

  test("renames one scenario and leaves the others and the original list alone", () => {
    const list = addScenario(addScenario([], "A", BASE), "B", BASE);

    const renamed = renameScenario(list, "scenario-2", " Cash buyer ");

    expect(renamed.map((s) => s.name)).toEqual(["A", "Cash buyer"]);
    expect(list.map((s) => s.name)).toEqual(["A", "B"]);
  });

  test("lets a scenario keep its own name but not take another's", () => {
    const list = addScenario(addScenario([], "A", BASE), "B", BASE);

    expect(scenarioNameError(list, "a", "scenario-1")).toBeNull();
    expect(renameScenario(list, "scenario-2", "A").map((s) => s.name)).toEqual(["A", "B"]);
    expect(renameScenario(list, "missing", "Z").map((s) => s.name)).toEqual(["A", "B"]);
  });

  test("removes by id and ignores an unknown id", () => {
    const list = addScenario(addScenario([], "A", BASE), "B", BASE);

    expect(removeScenario(list, "scenario-1").map((s) => s.name)).toEqual(["B"]);
    expect(removeScenario(list, "nope")).toEqual(list);
    expect(list).toHaveLength(2);
  });
});

describe("scenarioStorageSlot", () => {
  test("keeps the sample property's scenarios apart from any connected property's", () => {
    expect(scenarioStorageSlot(null)).toBe(SAMPLE_SCENARIO_SLOT);
    expect(scenarioStorageSlot(undefined)).toBe(SAMPLE_SCENARIO_SLOT);
    expect(scenarioStorageSlot("abc")).toBe("property:abc");
    expect(scenarioStorageSlot("sample")).not.toBe(SAMPLE_SCENARIO_SLOT);
  });
});

describe("parseSavedScenarios", () => {
  const valid = { id: "scenario-1", name: "A", assumptions: BASE };

  test("round-trips a stored list", () => {
    const stored = JSON.parse(JSON.stringify(addScenario([], "A", BASE)));

    expect(parseSavedScenarios(stored)).toEqual([valid]);
  });

  test("returns nothing for anything that is not a list", () => {
    expect(parseSavedScenarios(null)).toEqual([]);
    expect(parseSavedScenarios("[]")).toEqual([]);
    expect(parseSavedScenarios({ 0: valid })).toEqual([]);
  });

  test("drops entries with a missing, non-numeric or non-finite assumption", () => {
    const missingKey = { ...valid, id: "scenario-2", name: "B", assumptions: { ...BASE, monthlyRent: undefined } };
    const text = { ...valid, id: "scenario-3", name: "C", assumptions: { ...BASE, homeValue: "425000" } };
    const infinite = { ...valid, id: "scenario-4", name: "D", assumptions: { ...BASE, holdingYears: Number.POSITIVE_INFINITY } };

    expect(parseSavedScenarios([missingKey, text, infinite, null, 7, valid])).toEqual([valid]);
  });

  test("drops repeated ids and names, unknown keys and anything past the limit", () => {
    const extra = { ...valid, assumptions: { ...BASE, injected: 1 } };
    const many = ["A", "B", "C", "D"].map((name, i) => ({ id: `scenario-${i + 1}`, name, assumptions: BASE }));

    expect(parseSavedScenarios([extra])[0].assumptions).toEqual(BASE);
    expect(parseSavedScenarios([valid, { ...valid }, { ...valid, id: "scenario-9" }])).toEqual([valid]);
    expect(parseSavedScenarios(many)).toHaveLength(MAX_SCENARIOS);
  });

  test("keeps a readable save date, and keeps the scenario when the date is missing or unreadable", () => {
    const savedAt = "2026-12-21T20:00:00.000Z";
    const [dated] = JSON.parse(JSON.stringify(addScenario([], "A", BASE, savedAt)));

    expect(parseSavedScenarios([dated])).toEqual([{ ...valid, savedAt }]);
    expect(parseSavedScenarios([valid])).toEqual([valid]);
    expect(parseSavedScenarios([{ ...valid, savedAt: "last week" }])[0]).not.toHaveProperty("savedAt");
    expect(parseSavedScenarios([{ ...valid, savedAt: 5 }])).toEqual([valid]);
  });
});

describe("stressToAssumptions", () => {
  const neutral = { interestRateDeltaPercent: 0, holdingPeriodYears: BASE.holdingYears, marketAdjustmentPercent: 0, occupancyRatePercent: 95 };

  test("restates the sliders as assumptions without touching anything else", () => {
    const result = stressToAssumptions(BASE, { interestRateDeltaPercent: 1, holdingPeriodYears: 10, marketAdjustmentPercent: -10, occupancyRatePercent: 90 });

    expect(result).toEqual({ ...BASE, interestRatePercent: 7.5, monthlyRent: 2160, vacancyPercent: 10, holdingYears: 10 });
  });

  test("the occupancy slider never lowers the vacancy already assumed", () => {
    expect(diffAssumptions(BASE, stressToAssumptions(BASE, neutral))).toEqual([]);
    expect(diffAssumptions(BASE, stressToAssumptions(BASE, { ...neutral, occupancyRatePercent: 100 }))).toEqual([]);
  });

  test("never produces a negative rate, vacancy or holding period", () => {
    const result = stressToAssumptions(BASE, { interestRateDeltaPercent: -20, holdingPeriodYears: -3, marketAdjustmentPercent: 0, occupancyRatePercent: 140 });

    expect(result.interestRatePercent).toBe(0);
    expect(result.vacancyPercent).toBe(BASE.vacancyPercent);
    expect(result.holdingYears).toBe(0);
  });
});

describe("formatting", () => {
  test("formats each unit, with a true minus sign for negatives", () => {
    expect(formatMetricValue("currency", 84500.4)).toBe("$84,500");
    expect(formatMetricValue("currencyPerMonth", -312.6)).toBe("−$313/mo");
    expect(formatMetricValue("percent", 4.26)).toBe("4.3%");
    expect(formatMetricValue("years", 12.34)).toBe("12.3 yrs");
    expect(formatMetricValue("ratio", 1.234)).toBe("1.23x");
  });

  test("shows a dash rather than a figure when there is none", () => {
    expect(formatMetricValue("years", null)).toBe(NO_FIGURE);
    expect(formatMetricValue("currency", Number.NaN)).toBe(NO_FIGURE);
    expect(formatMetricDelta("currency", null)).toBe(NO_FIGURE);
  });

  test("signs differences and reports percentage differences in points", () => {
    expect(formatMetricDelta("currencyPerMonth", 120)).toBe("+$120/mo");
    expect(formatMetricDelta("currency", -41200)).toBe("−$41,200");
    expect(formatMetricDelta("percent", -1.44)).toBe("−1.4 pts");
    expect(formatMetricDelta("currency", 0)).toBe("no change");
  });
});

describe("a purchase with no cash invested", () => {
  test("reports no return rather than 0%, so it cannot look better or worse than a real one", () => {
    const noCash = computeScenarioOutcome(withChange({ downPaymentPercent: 0, closingCostPercent: 0, renovationBudget: 0 }));

    expect(noCash.totalCashInvested).toBe(0);
    expect(noCash.expectedAnnualReturnPercent).toBeNull();
    expect(noCash.totalReturnPercent).toBeNull();
    expect(byKey(diffScenarios(computeScenarioOutcome(BASE), noCash), "expectedAnnualReturnPercent").isBetter).toBeNull();
  });
});

describe("formatAssumption", () => {
  test("uses each input's own unit", () => {
    expect(formatAssumption("interestRatePercent", 6.5)).toBe("6.50%");
    expect(formatAssumption("annualAppreciationPercent", -2)).toBe("−2.00%");
    expect(formatAssumption("monthlyRent", 2400)).toBe("$2,400");
    expect(formatAssumption("loanTermYears", 30)).toBe("30");
    expect(formatAssumption("homeValue", NaN)).toBe(NO_FIGURE);
  });
});

describe("saved scenarios in the browser", () => {
  const memory = (initial: string | null = null) => {
    const data: { value: string | null } = { value: initial };
    return { getItem: () => data.value, setItem: (_key: string, value: string) => { data.value = value; } };
  };
  const list = addScenario([], "Bigger deposit", { ...DEFAULT_ASSUMPTIONS, downPaymentPercent: 30 });

  test("each property keeps its own list, and writing one leaves the others", () => {
    const store = memory();
    writeScenarios(store, null, list);
    writeScenarios(store, "prop-a", []);

    expect(SCENARIOS_STORAGE_KEY).toMatch(/v1$/);
    expect(readScenarios(store, null)).toEqual(list);
    expect(readScenarios(store, "prop-a")).toEqual([]);
  });

  test("corrupt or blocked storage reads as nothing saved, and a refused write is reported", () => {
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };

    expect(readScenarios(memory("{oops"), null)).toEqual([]);
    expect(readScenarios(memory("[1]"), null)).toEqual([]);
    expect(readScenarios(blocked, null)).toEqual([]);
    expect(writeScenarios(blocked, null, list)).toBe(false);
  });
});
