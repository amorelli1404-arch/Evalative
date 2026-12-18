import { describe, expect, test } from "vitest";
import { projectHolding, breakEvenSaleYear } from "./holdingProjection";
import { calculateInvestmentScenario, calculateScenarioCases, scenarioCaseInputs, type InvestmentScenarioInputs } from "./premiumTypes";

// Zero interest and zero appreciation keep every figure hand-checkable.
const FLAT: InvestmentScenarioInputs = {
  purchasePrice: 300000,
  renovationBudget: 10000,
  interestRatePercent: 0,
  loanTermYears: 30,
  downPaymentPercent: 20,
  monthlyRent: 2000,
  annualHoa: 0,
  annualInsurance: 1200,
  annualMaintenancePercent: 1,
  annualPropertyTaxPercent: 1,
  sellingCostPercent: 6,
  holdingYears: 5,
  annualAppreciationPercent: 0,
};

const GROWING: InvestmentScenarioInputs = {
  ...FLAT,
  purchasePrice: 350000,
  interestRatePercent: 6,
  monthlyRent: 2800,
  sellingCostPercent: 7,
  holdingYears: 7,
  annualAppreciationPercent: 4,
};

describe("projectHolding", () => {
  test("returns one point per year from purchase to the end of the holding period", () => {
    const points = projectHolding(FLAT);

    expect(points.map((p) => p.year)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  test("year 0 is the purchase: full loan, no rent yet, and selling at once loses the costs", () => {
    const [start] = projectHolding(FLAT);

    expect(start.propertyValue).toBe(300000);
    expect(start.loanBalance).toBe(240000);
    expect(start.equity).toBe(60000);
    expect(start.cumulativeCashFlow).toBe(0);
    // 60,000 equity - 18,000 selling costs - 70,000 cash in (deposit + renovation).
    expect(start.netIfSold).toBeCloseTo(-28000, 6);
  });

  test("the loan is paid down and rent accumulates year by year", () => {
    const points = projectHolding(FLAT);
    const scenario = calculateInvestmentScenario(FLAT);

    // 0% loan: 240,000 over 30 years = 8,000 of principal a year.
    expect(points[1].loanBalance).toBeCloseTo(232000, 6);
    expect(points[3].loanBalance).toBeCloseTo(216000, 6);
    expect(points[3].cumulativeCashFlow).toBeCloseTo(scenario.annualCashFlow * 3, 6);
  });

  test("the final year agrees exactly with the scenario the rest of the app reports", () => {
    for (const inputs of [FLAT, GROWING]) {
      const scenario = calculateInvestmentScenario(inputs);
      const end = projectHolding(inputs).at(-1)!;

      expect(end.propertyValue).toBeCloseTo(scenario.projectedValueAtExit, 6);
      expect(end.loanBalance).toBeCloseTo(scenario.remainingLoanBalanceAtExit, 6);
      expect(end.equity).toBeCloseTo(scenario.totalEquityAtExit, 6);
      expect(end.netIfSold).toBeCloseTo(scenario.netProfit, 6);
    }
  });

  test("each scenario case's final year matches that case's reported net profit", () => {
    const cases = calculateScenarioCases(GROWING);

    for (const scenarioCase of ["pessimistic", "base", "optimistic"] as const) {
      const end = projectHolding(scenarioCaseInputs(GROWING, scenarioCase)).at(-1)!;
      expect(end.netIfSold).toBeCloseTo(cases[scenarioCase].netProfit, 6);
    }
  });

  test("a holding period that is not a whole number ends on the exact period", () => {
    const points = projectHolding({ ...GROWING, holdingYears: 2.5 });

    expect(points.map((p) => p.year)).toEqual([0, 1, 2, 2.5]);
    expect(points.at(-1)!.netIfSold).toBeCloseTo(calculateInvestmentScenario({ ...GROWING, holdingYears: 2.5 }).netProfit, 6);
  });

  test("returns only the purchase point when the holding period is zero or invalid", () => {
    expect(projectHolding({ ...FLAT, holdingYears: 0 }).map((p) => p.year)).toEqual([0]);
    expect(projectHolding({ ...FLAT, holdingYears: Number.NaN }).map((p) => p.year)).toEqual([0]);
  });
});

describe("breakEvenSaleYear", () => {
  test("is the first year in which selling would return more than was put in", () => {
    const points = projectHolding(GROWING);
    const year = breakEvenSaleYear(points);

    expect(year).not.toBeNull();
    expect(points.find((p) => p.year === year)!.netIfSold).toBeGreaterThanOrEqual(0);
    expect(points.filter((p) => p.year < (year as number)).every((p) => p.netIfSold < 0)).toBe(true);
  });

  test("is null when no year in the holding period gets back to zero", () => {
    const losing = projectHolding({ ...FLAT, monthlyRent: 500 });

    expect(breakEvenSaleYear(losing)).toBeNull();
  });
});
