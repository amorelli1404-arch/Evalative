import { describe, expect, test } from "vitest";
import {
  HOLDING_VIEWS,
  breakEvenSaleYear,
  breakEvenSaleYearBeyondHold,
  holdingMetricSeries,
  holdingSeries,
  holdingViewCrossesZero,
  projectHolding,
  projectionYears,
} from "./holdingProjection";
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
  test("returns one point per year from purchase to the end of the years you keep it", () => {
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

  test("a years you keep it that is not a whole number ends on the exact period", () => {
    const points = projectHolding({ ...GROWING, holdingYears: 2.5 });

    expect(points.map((p) => p.year)).toEqual([0, 1, 2, 2.5]);
    expect(points.at(-1)!.netIfSold).toBeCloseTo(calculateInvestmentScenario({ ...GROWING, holdingYears: 2.5 }).netProfit, 6);
  });

  test("returns only the purchase point when the years you keep it is zero or invalid", () => {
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

  test("is null when no year in the years you keep it gets back to zero", () => {
    const losing = projectHolding({ ...FLAT, monthlyRent: 500 });

    expect(breakEvenSaleYear(losing)).toBeNull();
  });
});

describe("breakEvenSaleYearBeyondHold", () => {
  test("finds the year when the hold is too short to get there", () => {
    const full = breakEvenSaleYear(projectHolding({ ...GROWING, holdingYears: 40 })) as number;
    expect(full).toBeGreaterThan(1);

    expect(breakEvenSaleYearBeyondHold({ ...GROWING, holdingYears: 1 })).toBe(full);
  });

  test("only looks past the hold", () => {
    expect(breakEvenSaleYearBeyondHold(GROWING)).toBe(GROWING.holdingYears + 1);
  });

  test("is null when no year up to the limit gets there", () => {
    expect(breakEvenSaleYearBeyondHold({ ...FLAT, monthlyRent: 500 })).toBeNull();
    const slow = { ...GROWING, annualAppreciationPercent: 1, holdingYears: 1 };
    const reached = breakEvenSaleYearBeyondHold(slow) as number;
    expect(reached).toBeGreaterThan(2);
    expect(breakEvenSaleYearBeyondHold(slow, reached - 1)).toBeNull();
    expect(breakEvenSaleYearBeyondHold({ ...GROWING, holdingYears: 40 })).toBeNull();
  });
});

describe("holdingMetricSeries", () => {
  test("is one column of the projection, one value per year", () => {
    const points = projectHolding(GROWING);

    expect(projectionYears(points)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(holdingMetricSeries(points, "loanBalance")).toEqual(points.map((p) => p.loanBalance));
    expect(holdingMetricSeries(points, "equity")).toEqual(points.map((p) => p.equity));
    expect(holdingMetricSeries(points, "cumulativeCashFlow")).toEqual(points.map((p) => p.cumulativeCashFlow));
  });

  test("with no interest the loan falls by the same amount every year and cash flow builds evenly", () => {
    const points = projectHolding(FLAT);

    // loan 240,000 over 30 years = 8,000 a year; cash flow 2,000*12 - 1,200 - 3,000 - 3,000 - 8,000 = 8,800 a year
    holdingMetricSeries(points, "loanBalance").forEach((value, year) => expect(value).toBeCloseTo(240000 - 8000 * year, 6));
    holdingMetricSeries(points, "cumulativeCashFlow").forEach((value, year) => expect(value).toBeCloseTo(8800 * year, 6));
    holdingMetricSeries(points, "equity").forEach((value, year) => expect(value).toBeCloseTo(60000 + 8000 * year, 6));
  });

  test("ends on the figures the scenario engine reports", () => {
    const scenario = calculateInvestmentScenario(GROWING);
    const points = projectHolding(GROWING);

    expect(holdingMetricSeries(points, "equity").at(-1)).toBeCloseTo(scenario.totalEquityAtExit, 6);
    expect(holdingMetricSeries(points, "loanBalance").at(-1)).toBeCloseTo(scenario.remainingLoanBalanceAtExit, 6);
    expect(holdingMetricSeries(points, "cumulativeCashFlow").at(-1)).toBeCloseTo(scenario.annualCashFlow * GROWING.holdingYears, 6);
  });

  test("is empty for an empty projection", () => {
    expect(holdingMetricSeries([], "equity")).toEqual([]);
    expect(projectionYears([])).toEqual([]);
  });
});

describe("holdingSeries", () => {
  const cases = (["base", "optimistic", "pessimistic"] as const).map((key) => ({
    key,
    points: projectHolding(scenarioCaseInputs(GROWING, key)),
  }));

  test("gives one line per scenario case for net-if-sold, cash flow and equity", () => {
    for (const [view, metric] of [["net_if_sold", "netIfSold"], ["cash_flow", "cumulativeCashFlow"], ["equity", "equity"]] as const) {
      const series = holdingSeries(view, cases);

      expect(series.map((s) => s.key)).toEqual(["base", "optimistic", "pessimistic"]);
      series.forEach((s, i) => expect(s.values).toEqual(cases[i].points.map((p) => p[metric])));
    }
  });

  test("gives value and loan balance for the first projection only, with equity as the gap between them", () => {
    const [value, loan] = holdingSeries("value_and_loan", cases);

    expect([value.key, loan.key]).toEqual(["propertyValue", "loanBalance"]);
    value.values.forEach((v, i) => expect(v - loan.values[i]).toBeCloseTo(cases[0].points[i].equity, 6));
  });

  test("returns nothing when there is no projection to draw", () => {
    for (const view of HOLDING_VIEWS) expect(holdingSeries(view, [])).toEqual([]);
  });

  test("asks for a zero line only on the views that can go negative", () => {
    expect(HOLDING_VIEWS.filter(holdingViewCrossesZero)).toEqual(["net_if_sold", "cash_flow"]);
  });
});
