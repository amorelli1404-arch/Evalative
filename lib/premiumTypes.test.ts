/**
 * lib/premiumTypes.test.ts
 *
 * Unit tests for the Investment Scenario Simulator's calculation functions
 * (Task 3). Same discipline as the backend's tests/test_roi_engine.py and
 * tests/test_condition_adjustment.py: hand-calculated reference cases using
 * round, simple inputs (0% interest, 0% appreciation) so the expected
 * values can be verified by hand, plus explicit edge-case/contract tests
 * (zero cash invested, fully-amortized loan, case ordering).
 */

import { describe, expect, it } from "vitest";
import {
  DEFAULT_ASSUMPTIONS,
  calculateFinancing,
  calculateRentVsBuy,
  calculateScenarioOutcome,
  calculateSellVsRent,
  toCapitalInputs,
  toFinancingInputs,
  calculateMicroMarketSensitivity,
  calculateInvestmentScenario,
  calculateInvestmentVerdict,
  calculateRemainingLoanBalance,
  calculateScenarioCases,
  type InvestmentScenarioInputs,
} from "./premiumTypes";

describe("calculateRemainingLoanBalance", () => {
  it("at 0% interest, balance declines linearly with payments made", () => {
    // 240000 over 30 years (360 payments), 10 years (120 payments) elapsed
    // -> exactly 2/3 of the term remains, so exactly 2/3 of the balance.
    const balance = calculateRemainingLoanBalance(240000, 0, 30, 10);
    expect(balance).toBeCloseTo(240000 * (2 / 3), 6);
  });

  it("returns the full loan amount when no years have elapsed", () => {
    expect(calculateRemainingLoanBalance(240000, 6, 30, 0)).toBeCloseTo(240000, 6);
  });

  it("returns 0 once the full term has elapsed", () => {
    expect(calculateRemainingLoanBalance(240000, 6, 30, 30)).toBeCloseTo(0, 6);
    // Elapsed beyond the term must still clamp to 0, never go negative.
    expect(calculateRemainingLoanBalance(240000, 6, 30, 45)).toBeCloseTo(0, 6);
  });
});

describe("calculateInvestmentScenario", () => {
  // Zero interest rate and zero appreciation make every figure here
  // hand-verifiable: the mortgage payment is a plain linear split, and the
  // exit value equals the purchase price exactly.
  const CASE_A: InvestmentScenarioInputs = {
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
    holdingYears: 10,
    annualAppreciationPercent: 0,
  };

  it("matches a hand-calculated reference case at 0% interest and 0% appreciation", () => {
    const result = calculateInvestmentScenario(CASE_A);

    const downPayment = 300000 * 0.2; // 60000
    const loanAmount = 300000 - downPayment; // 240000
    const expectedTotalCashInvested = downPayment + 10000; // 70000
    expect(result.totalCashInvested).toBeCloseTo(expectedTotalCashInvested, 6);

    const expectedMonthlyMortgage = loanAmount / (30 * 12); // 666.67
    const expectedMonthlyCost = expectedMonthlyMortgage + 0 + 1200 / 12 + 3000 / 12 + 3000 / 12;
    const expectedMonthlyCashFlow = 2000 - expectedMonthlyCost;
    expect(result.monthlyCashFlow).toBeCloseTo(expectedMonthlyCashFlow, 6);
    expect(result.annualCashFlow).toBeCloseTo(expectedMonthlyCashFlow * 12, 6);

    expect(result.cashOnCashReturnPercent).toBeCloseTo((result.annualCashFlow / expectedTotalCashInvested) * 100, 6);
    expect(result.breakevenYears).not.toBeNull();
    expect(result.breakevenYears as number).toBeCloseTo(expectedTotalCashInvested / result.annualCashFlow, 6);

    // 0% appreciation -> exit value equals purchase price exactly.
    expect(result.projectedValueAtExit).toBeCloseTo(300000, 6);
    // 0% interest, 10 of 30 years elapsed -> 2/3 of the loan remains.
    expect(result.remainingLoanBalanceAtExit).toBeCloseTo(loanAmount * (2 / 3), 6);
    const expectedEquity = 300000 - loanAmount * (2 / 3);
    expect(result.totalEquityAtExit).toBeCloseTo(expectedEquity, 6);
    const expectedSellingCosts = 300000 * 0.06;
    expect(result.netSaleProceedsAtExit).toBeCloseTo(expectedEquity - expectedSellingCosts, 6);

    const expectedNetProfit =
      expectedEquity - expectedSellingCosts + result.annualCashFlow * 10 - expectedTotalCashInvested;
    expect(result.netProfit).toBeCloseTo(expectedNetProfit, 6);
    expect(result.roiPercent).toBeCloseTo((expectedNetProfit / expectedTotalCashInvested) * 100, 6);
  });

  it("never fabricates a breakeven year when annual cash flow is zero or negative", () => {
    const result = calculateInvestmentScenario({ ...CASE_A, monthlyRent: 0 });
    expect(result.annualCashFlow).toBeLessThan(0);
    expect(result.breakevenYears).toBeNull();
  });

  it("never divides by zero when no cash is invested (fully financed, no renovation)", () => {
    const result = calculateInvestmentScenario({ ...CASE_A, downPaymentPercent: 0, renovationBudget: 0 });
    expect(result.totalCashInvested).toBe(0);
    expect(result.cashOnCashReturnPercent).toBeNull();
    expect(result.roiPercent).toBeNull();
    expect(Number.isFinite(result.netProfit)).toBe(true);
  });

  it("stops charging mortgage payments once the loan is paid off", () => {
    // 240000 over 10 years at 0% = 2000 a month, gone for the last 5 of 15 years.
    const result = calculateInvestmentScenario({ ...CASE_A, loanTermYears: 10, holdingYears: 15 });
    expect(result.cumulativeCashFlow).toBeCloseTo(result.annualCashFlow * 15 + 2000 * 12 * 5, 6);
    expect(result.netProfit).toBeCloseTo(result.netSaleProceedsAtExit + result.cumulativeCashFlow - result.totalCashInvested, 6);
  });
});

describe("capital decisions", () => {
  // 0% interest, 0% growth, no tax, upkeep or insurance: every figure can be checked by hand.
  const PLAIN = {
    ...DEFAULT_ASSUMPTIONS, homeValue: 300000, downPaymentPercent: 20, interestRatePercent: 0, loanTermYears: 20, monthlyRent: 1500,
    annualInsurance: 0, annualMaintenancePercent: 0, annualPropertyTaxPercent: 0, annualAppreciationPercent: 0, holdingYears: 10, sellingCostPercent: 5,
  };

  it("sell vs rent takes the loan off both paths", () => {
    // Sell: 285000 - 240000 owed = 45000, at 5% for 10 years = 73300. Rent: 500 x 120 + 285000 - 120000 = 225000.
    const result = calculateSellVsRent(toCapitalInputs(PLAIN));
    expect(result.recommendedAction).toBe("Rent it out");
    expect(result.netAdvantage).toBe(Math.round(225000 - 45000 * Math.pow(1.05, 10)));
  });

  it("sell vs rent counts vacancy and the management fee, rent vs buy does not", () => {
    const withCosts = { ...PLAIN, vacancyPercent: 10, managementPercent: 10 };
    // Rent kept: 1500 x 0.9 x 0.9 = 1215, so 285 a month less over 120 months.
    const before = calculateSellVsRent(toCapitalInputs(PLAIN)).netAdvantage;
    expect(before - calculateSellVsRent(toCapitalInputs(withCosts)).netAdvantage).toBe(285 * 120);
    expect(calculateRentVsBuy(toCapitalInputs(withCosts))).toEqual(calculateRentVsBuy(toCapitalInputs(PLAIN)));
  });

  it("rent vs buy does not count principal repaid as a cost", () => {
    // Rent: 180000. Buy: 120000 paid, all of it principal, plus 15000 selling costs.
    const result = calculateRentVsBuy(toCapitalInputs(PLAIN));
    expect(result.recommendedAction).toBe("Buy");
    expect(result.netAdvantage).toBe(180000 - 15000);
  });

  it("stays finite when a sale would not clear the loan", () => {
    const result = calculateSellVsRent(toCapitalInputs({ ...PLAIN, downPaymentPercent: 0, monthlyRent: 0 }));
    expect(Number.isFinite(result.netAdvantage)).toBe(true);
    expect(result.confidenceScore).toBeLessThanOrEqual(95);
  });

  it("the hold, rent or sell read nets the same as the model's own cash flow", () => {
    const assumptions = { ...DEFAULT_ASSUMPTIONS, monthlyRent: 3900, vacancyPercent: 10, managementPercent: 10 };
    const financing = toFinancingInputs(assumptions);
    const read = calculateScenarioOutcome(
      { interestRateDeltaPercent: 0, holdingPeriodYears: 7, marketAdjustmentPercent: 0, occupancyRatePercent: 90 }, financing);
    expect(read.projectedMonthlyNet).toBe(Math.round(calculateFinancing(financing).monthlyRentalYield));
  });
});

describe("calculateScenarioCases", () => {
  const PROFITABLE_INPUT: InvestmentScenarioInputs = {
    purchasePrice: 350000,
    renovationBudget: 15000,
    interestRatePercent: 6,
    loanTermYears: 30,
    downPaymentPercent: 20,
    monthlyRent: 2800,
    annualHoa: 0,
    annualInsurance: 1400,
    annualMaintenancePercent: 1,
    annualPropertyTaxPercent: 1.1,
    sellingCostPercent: 7,
    holdingYears: 7,
    annualAppreciationPercent: 4,
  };

  it("base case exactly matches calling calculateInvestmentScenario directly", () => {
    const cases = calculateScenarioCases(PROFITABLE_INPUT);
    const direct = calculateInvestmentScenario(PROFITABLE_INPUT);
    expect(cases.base).toEqual(direct);
  });

  it("orders optimistic > base > pessimistic net profit for a profitable scenario", () => {
    const cases = calculateScenarioCases(PROFITABLE_INPUT);
    expect(cases.optimistic.netProfit).toBeGreaterThan(cases.base.netProfit);
    expect(cases.base.netProfit).toBeGreaterThan(cases.pessimistic.netProfit);
  });
});

describe("calculateInvestmentVerdict", () => {
  const HIGH_CONFIDENCE = 0.9;

  it("returns strong_buy when the estimate is at least 10% above asking, with high confidence", () => {
    const result = calculateInvestmentVerdict(300000, 335000, HIGH_CONFIDENCE);
    expect(result.verdict).toBe("strong_buy");
    expect(result.deltaPercent).toBeCloseTo(11.7, 1);
    expect(result.confidenceGated).toBe(false);
  });

  it("returns buy between 3% and 10% underpriced", () => {
    const result = calculateInvestmentVerdict(300000, 315000, HIGH_CONFIDENCE);
    expect(result.verdict).toBe("buy");
  });

  it("returns fair_value within +/-3%", () => {
    const result = calculateInvestmentVerdict(300000, 305000, HIGH_CONFIDENCE);
    expect(result.verdict).toBe("fair_value");
  });

  it("returns overpriced between 3% and 10% overpriced", () => {
    const result = calculateInvestmentVerdict(300000, 285000, HIGH_CONFIDENCE);
    expect(result.verdict).toBe("overpriced");
  });

  it("returns avoid when the asking price is at least 10% above the estimate, with high confidence", () => {
    const result = calculateInvestmentVerdict(300000, 260000, HIGH_CONFIDENCE);
    expect(result.verdict).toBe("avoid");
    expect(result.confidenceGated).toBe(false);
  });

  it("caps a would-be strong_buy down to buy when confidence is low", () => {
    const result = calculateInvestmentVerdict(300000, 335000, 0.3);
    expect(result.verdict).toBe("buy");
    expect(result.confidenceGated).toBe(true);
  });

  it("caps a would-be avoid up to overpriced when confidence is low", () => {
    const result = calculateInvestmentVerdict(300000, 260000, 0.3);
    expect(result.verdict).toBe("overpriced");
    expect(result.confidenceGated).toBe(true);
  });

  it("caps a would-be strong_buy down to buy when confidence is null (no AVM, comps-only fallback)", () => {
    const result = calculateInvestmentVerdict(300000, 335000, null);
    expect(result.verdict).toBe("buy");
    expect(result.confidenceGated).toBe(true);
  });

  it("does not gate fair_value or buy/overpriced even with low confidence", () => {
    const fair = calculateInvestmentVerdict(300000, 302000, 0.1);
    expect(fair.verdict).toBe("fair_value");
    expect(fair.confidenceGated).toBe(false);
  });

  it("falls back to fair_value with confidenceGated when there is no estimate at all", () => {
    const result = calculateInvestmentVerdict(300000, null, null);
    expect(result.verdict).toBe("fair_value");
    expect(result.confidenceGated).toBe(true);
    expect(result.deltaPercent).toBe(0);
  });

  it("falls back to fair_value with confidenceGated when asking price is zero or negative", () => {
    const result = calculateInvestmentVerdict(0, 300000, HIGH_CONFIDENCE);
    expect(result.verdict).toBe("fair_value");
    expect(result.confidenceGated).toBe(true);
  });
});

describe("vacancy, management and closing costs", () => {
  const BASE: InvestmentScenarioInputs = {
    purchasePrice: 300000,
    renovationBudget: 0,
    interestRatePercent: 0,
    loanTermYears: 30,
    downPaymentPercent: 100,
    monthlyRent: 2000,
    annualHoa: 0,
    annualInsurance: 0,
    annualMaintenancePercent: 0,
    annualPropertyTaxPercent: 0,
    sellingCostPercent: 0,
    holdingYears: 10,
    annualAppreciationPercent: 0,
  };

  it("leaves every result unchanged when the new inputs are omitted", () => {
    const withZeros = calculateInvestmentScenario({ ...BASE, vacancyPercent: 0, managementPercent: 0, closingCostPercent: 0 });
    expect(withZeros).toEqual(calculateInvestmentScenario(BASE));
  });

  it("deducts vacancy from rent, then management from the rent actually collected", () => {
    // 2,000 rent, 5% vacancy -> 1,900 collected; 10% management on 1,900 = 190
    const result = calculateInvestmentScenario({ ...BASE, vacancyPercent: 5, managementPercent: 10 });
    expect(result.monthlyCashFlow).toBeCloseTo(1710, 6);
  });

  it("adds closing costs to the cash invested", () => {
    const result = calculateInvestmentScenario({ ...BASE, closingCostPercent: 3 });
    expect(result.totalCashInvested).toBeCloseTo(309000, 6);
  });

  it("keeps ownership costs free of vacancy and management (used by rent-vs-buy)", () => {
    const f = calculateFinancing({
      purchasePrice: 300000, interestRatePercent: 0, loanTermYears: 30, downPaymentPercent: 100,
      annualHoa: 1200, annualInsurance: 0, annualMaintenancePercent: 0, annualPropertyTaxPercent: 0,
      monthlyRentalEstimate: 2000, vacancyPercent: 10, managementPercent: 10,
    });
    expect(f.totalMonthlyCost).toBeCloseTo(100, 6);
    expect(f.monthlyVacancyLoss).toBeCloseTo(200, 6);
    expect(f.monthlyManagement).toBeCloseTo(180, 6);
    expect(f.monthlyRentalYield).toBeCloseTo(2000 - 200 - 180 - 100, 6);
  });
});

describe("calculateMicroMarketSensitivity", () => {
  it("projects the local price impact from the rate change and the user's coefficient", () => {
    const r = calculateMicroMarketSensitivity(1.3, 7.15, -0.13);
    expect(r.projectedLocalPriceImpactPercent).toBeCloseTo(0.17, 2);
  });

  it("describes the coefficient as the user's assumption, never as history", () => {
    for (const coefficient of [0.5, 1.0, 1.5]) {
      const text = calculateMicroMarketSensitivity(coefficient, 7, 0.1).interpretation;
      expect(text).not.toMatch(/historically/i);
      expect(text).toMatch(/you are assuming/i);
    }
  });
});

describe("renovation recoup rates", () => {
  it("uses the sourced national kitchen rates, split into minor and major remodels", async () => {
    const { NATIONAL_ROI_BY_PROJECT: table, calculateProjectROI: roi } = await import("./premiumTypes");
    const { NATIONAL_KITCHEN_RECOUP_RATE } = await import("./kitchenRenovation/valueImpact");
    expect(table.kitchen_minor.recoupRate).toBe(NATIONAL_KITCHEN_RECOUP_RATE.minor);
    expect(table.kitchen_major.recoupRate).toBe(NATIONAL_KITCHEN_RECOUP_RATE.major);
    // Value added reproduces the published resale values to within rounding of the published rate.
    expect(roi("kitchen_minor")).toMatchObject({ costEstimate: 27492, valueAdded: 26420, roiPercent: 96.1 });
    expect(roi("kitchen_major")).toMatchObject({ costEstimate: 79982, valueAdded: 39591, roiPercent: 49.5 });
    expect(roi("bathroom")).toMatchObject({ costEstimate: 25251, valueAdded: 18610, roiPercent: 73.7 });
    expect(roi("addition")).toMatchObject({ costEstimate: 164649, valueAdded: 58450, roiPercent: 35.5 });
    expect(roi("curb_appeal")).toMatchObject({ costEstimate: 9000, valueAdded: 9000, roiPercent: 100 });
    for (const entry of Object.values(table)) expect(entry.source.url).toMatch(/^https:\/\//);
  });
});
