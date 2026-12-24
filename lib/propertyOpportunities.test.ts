import { describe, expect, test } from "vitest";
import { DEFAULT_ASSUMPTIONS, calculateFinancing, toFinancingInputs, type FinancingInputs } from "./premiumTypes";
import { MAX_OPPORTUNITIES, buildOpportunities, ownPlanSummary, rentForZeroCashFlow, type OpportunityInput } from "./propertyOpportunities";
import { customProject, defaultPlanProjects, type PlanProject } from "./renovationPlan";
import type { VerdictChange } from "./verdictSensitivity";

const FINANCING: FinancingInputs = toFinancingInputs(DEFAULT_ASSUMPTIONS);
const cashFlowAt = (inputs: FinancingInputs, rent: number) => calculateFinancing({ ...inputs, monthlyRentalEstimate: rent }).monthlyRentalYield;

const change = (lever: VerdictChange["lever"], currentValue: number, thresholdValue: number, direction: VerdictChange["direction"] = "improves"): VerdictChange => ({
  lever, direction, currentValue, thresholdValue, previousValue: currentValue, resultingRating: "hold",
});
const CHANGES = [change("price", 425000, 398000), change("rent", 2400, 2650), change("rate", 6.5, 5.875)];
const ROOF: PlanProject = { ...customProject("own-1", "New roof"), cost: 10000, valueAdded: 16000 };
const SETTINGS = { sellingCostPercent: 6, monthsOfWork: 2, monthlyCarryingCost: 500 };
const PLAN = ownPlanSummary([ROOF], SETTINGS);

const build = (overrides: Partial<OpportunityInput> = {}) =>
  buildOpportunities({ isStartingPrice: false, isOwnFigures: false, verdictChanges: [], financing: FINANCING, monthlyCashFlow: cashFlowAt(FINANCING, FINANCING.monthlyRentalEstimate), plan: null, ...overrides });

describe("rentForZeroCashFlow", () => {
  test.each([
    { name: "no empty months or management", inputs: FINANCING },
    { name: "empty months and management", inputs: { ...FINANCING, vacancyPercent: 7, managementPercent: 9 } },
    { name: "no rent entered", inputs: { ...FINANCING, monthlyRentalEstimate: 0 } },
  ])("gives a rent at which cash flow is zero: $name", ({ inputs }) => {
    const rent = rentForZeroCashFlow(inputs);

    expect(rent).not.toBeNull();
    expect(Math.abs(cashFlowAt(inputs, rent as number))).toBeLessThan(0.01);
  });

  test("is null when no rent is ever kept", () => {
    expect(rentForZeroCashFlow({ ...FINANCING, vacancyPercent: 100 })).toBeNull();
    expect(rentForZeroCashFlow({ ...FINANCING, managementPercent: 100 })).toBeNull();
  });

  test("is null when the figures do not give a number", () => {
    expect(rentForZeroCashFlow({ ...FINANCING, loanTermYears: 0 })).toBeNull();
  });
});

describe("ownPlanSummary", () => {
  test("is null for the untouched national plan, and when national projects are only checked", () => {
    expect(ownPlanSummary(defaultPlanProjects(), SETTINGS)).toBeNull();
    expect(ownPlanSummary(defaultPlanProjects().map((project) => ({ ...project, isSelected: true })), SETTINGS)).toBeNull();
  });

  test("is null while the user's own project is unselected or has no figures", () => {
    expect(ownPlanSummary([{ ...ROOF, isSelected: false }], SETTINGS)).toBeNull();
    expect(ownPlanSummary([customProject("own-2", "Paint")], SETTINGS)).toBeNull();
  });

  test("sums the plan once a selected project has the user's figures", () => {
    expect(ownPlanSummary([ROOF], SETTINGS)).toMatchObject({ selectedCount: 1, totalCost: 10000, netGain: 16000 * 0.94 - 10000 - 1000 });
  });
});

describe("buildOpportunities", () => {
  test("lists what would lift the verdict for a loaded home, each with its section", () => {
    const list = build({ verdictChanges: CHANGES, monthlyCashFlow: 100 });

    expect(list.map((entry) => [entry.id, entry.view])).toEqual([["verdict-price", "financial"], ["verdict-rent", "rental"], ["verdict-rate", "financial"]]);
    expect(list[0].title).toContain("$398,000");
    expect(list[0].detail).toContain("$27,000");
  });

  test("ignores changes that would weaken the verdict", () => {
    expect(build({ verdictChanges: [change("price", 425000, 450000, "weakens")], monthlyCashFlow: 100 })).toEqual([]);
  });

  test("never rests a row for an own home on the verdict", () => {
    const list = build({ isOwnFigures: true, verdictChanges: CHANGES, plan: PLAN, monthlyCashFlow: -200 });

    expect(list.map((entry) => entry.id)).toEqual(["zero-cash-flow", "renovation-plan"]);
  });

  test("gives the rent that covers the costs only while the home runs at a loss", () => {
    const [row] = build({ monthlyCashFlow: -200 });
    const rent = Math.ceil(rentForZeroCashFlow(FINANCING) as number);

    expect(row.title).toContain(`$${rent.toLocaleString("en-US")}`);
    expect(row.view).toBe("rental");
    expect(build({ monthlyCashFlow: 0 })).toEqual([]);
    expect(build({ monthlyCashFlow: -0.2 })).toEqual([]);
  });

  test("leaves out a renovation plan that does not gain", () => {
    const losing = ownPlanSummary([{ ...ROOF, valueAdded: 4000 }], SETTINGS);

    expect(build({ plan: losing, monthlyCashFlow: 100 })).toEqual([]);
    expect(build({ plan: PLAN, monthlyCashFlow: 100 }).map((entry) => entry.view)).toEqual(["renovation"]);
  });

  test("is empty while the price is still the starting figure", () => {
    expect(build({ isStartingPrice: true, verdictChanges: CHANGES, plan: PLAN, monthlyCashFlow: -200 })).toEqual([]);
  });

  test("stops at the cap and still names the user's own plan", () => {
    const list = build({ verdictChanges: CHANGES, plan: PLAN, monthlyCashFlow: -200 });

    expect(list).toHaveLength(MAX_OPPORTUNITIES);
    expect(MAX_OPPORTUNITIES).toBe(4);
    expect(list.map((entry) => entry.id)).toContain("renovation-plan");
    expect(new Set(list.map((entry) => entry.id)).size).toBe(list.length);
  });
});
