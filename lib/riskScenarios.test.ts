import { describe, expect, test } from "vitest";
import { calculateInvestmentScenario, type InvestmentScenarioInputs } from "./premiumTypes";
import { projectHolding } from "./holdingProjection";
import { buildRiskScenarios, projectHorizons } from "./riskScenarios";

const BASE: InvestmentScenarioInputs = {
  purchasePrice: 400000, renovationBudget: 0, interestRatePercent: 6.5, loanTermYears: 30, downPaymentPercent: 20, monthlyRent: 2600,
  annualHoa: 0, annualInsurance: 1800, annualMaintenancePercent: 1, annualPropertyTaxPercent: 1.2, sellingCostPercent: 6, holdingYears: 7,
  annualAppreciationPercent: 3, vacancyPercent: 5, managementPercent: 8, closingCostPercent: 3,
};

const byId = (id: string) => buildRiskScenarios(BASE).filter((scenario) => scenario.id === id)[0];

describe("buildRiskScenarios", () => {
  test("every scenario leaves the investor worse off than the base case", () => {
    for (const scenario of buildRiskScenarios(BASE)) {
      expect(scenario.netProfitChange).toBeLessThan(0);
      expect(scenario.monthlyCashFlowChange).toBeLessThanOrEqual(0);
    }
  });

  test("a 10% rent fall costs 10% of the collected rent each month, after empty months and management", () => {
    const expected = -260 * (1 - 0.05) * (1 - 0.08);

    expect(byId("rent_fall").monthlyCashFlowChange).toBeCloseTo(expected, 6);
    expect(byId("rent_fall").annualCashFlowChange).toBeCloseTo(expected * 12, 6);
  });

  test("two more empty months cost two months of rent a year, less the management not charged on it", () => {
    expect(byId("vacancy").annualCashFlowChange).toBeCloseTo(-2 * 2600 * (1 - 0.08), 6);
  });

  test("a rate rise matches the engine run at the higher rate", () => {
    const shocked = calculateInvestmentScenario({ ...BASE, interestRatePercent: 7.5 });

    expect(byId("rate_rise").monthlyCashFlow).toBeCloseTo(shocked.monthlyCashFlow, 6);
    expect(byId("rate_rise").netProfit).toBeCloseTo(shocked.netProfit, 6);
  });

  test("more expensive upkeep costs half the maintenance budget again", () => {
    expect(byId("upkeep_rise").annualCashFlowChange).toBeCloseTo(-0.5 * 0.01 * 400000, 6);
  });

  test("a lower sale value leaves monthly cash flow alone and cuts profit by the lost value net of selling costs", () => {
    const base = calculateInvestmentScenario(BASE);
    const scenario = byId("value_fall");

    expect(scenario.monthlyCashFlowChange).toBe(0);
    expect(scenario.netProfitChange).toBeCloseTo(-base.projectedValueAtExit * 0.1 * 0.94, 6);
  });

  test("states the changed figures in words", () => {
    expect(byId("rate_rise").change).toBe("6.5% becomes 7.5% for the whole loan.");
    expect(byId("rent_fall").change).toBe("$2,600 a month becomes $2,340.");
  });

  test("does not change the inputs it was given", () => {
    const before = JSON.stringify(BASE);
    buildRiskScenarios(BASE);

    expect(JSON.stringify(BASE)).toBe(before);
  });
});

describe("projectHorizons", () => {
  test("gives the five- and ten-year positions whatever years you keep it is set", () => {
    const [five, ten] = projectHorizons(BASE);
    const tenYearPath = projectHolding({ ...BASE, holdingYears: 10 });

    expect(five.years).toBe(5);
    expect(five.equity).toBeCloseTo(tenYearPath[5].equity, 6);
    expect(ten.netIfSold).toBeCloseTo(tenYearPath[10].netIfSold, 6);
    expect(ten.propertyValue).toBeCloseTo(400000 * 1.03 ** 10, 4);
  });

  test("equity is value minus the loan at each horizon", () => {
    for (const snapshot of projectHorizons(BASE)) {
      expect(snapshot.equity).toBeCloseTo(snapshot.propertyValue - snapshot.loanBalance, 6);
    }
  });
});
