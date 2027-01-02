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
  missingSizeNote,
  recalculateEstimateFromComps,
  scenarioCaseInputs,
  toInvestmentScenarioInputs,
  OPTIMISTIC_APPRECIATION_DELTA_PP,
  OPTIMISTIC_COST_DELTA_PCT,
  OPTIMISTIC_RENT_DELTA_PCT,
  PESSIMISTIC_APPRECIATION_DELTA_PP,
  PESSIMISTIC_COST_DELTA_PCT,
  PESSIMISTIC_RENT_DELTA_PCT,
  STANDARD_CASE_SPREAD,
  type InvestmentScenarioInputs,
} from "./premiumTypes";
import { parseStoredAssumptions } from "./assumptionStorage";
import { parseSavedScenarios } from "./scenarioCompare";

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

  it("matches a hand-calculated reference case at 0% interest and 0% home price growth", () => {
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

describe("big decisions", () => {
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

  it("sell vs rent counts empty months and the management fee, rent vs buy does not", () => {
    const withCosts = { ...PLAIN, vacancyPercent: 10, managementPercent: 10 };
    // Rent kept: 1500 x 0.9 x 0.9 = 1215, so 285 a month less over 120 months.
    const before = calculateSellVsRent(toCapitalInputs(PLAIN)).netAdvantage;
    expect(before - calculateSellVsRent(toCapitalInputs(withCosts)).netAdvantage).toBe(285 * 120);
    expect(calculateRentVsBuy(toCapitalInputs(withCosts))).toEqual(calculateRentVsBuy(toCapitalInputs(PLAIN)));
  });

  it("rent vs buy does not count principal repaid as a cost", () => {
    // Rent: 180000. Buy: 120000 paid, all of it principal, plus 15000 selling costs.
    // Renting keeps the 60000 down payment invested at 5%, but costs 500 a month more, which the buyer invests.
    const monthlyRate = Math.pow(1.05, 1 / 12) - 1;
    const fromSavings = 500 * ((Math.pow(1.05, 10) - 1) / monthlyRate) - 500 * 120;
    const earned = 60000 * (Math.pow(1.05, 10) - 1) - fromSavings;
    const result = calculateRentVsBuy(toCapitalInputs(PLAIN));
    expect(result.recommendedAction).toBe("Buy");
    expect(result.netAdvantage).toBe(Math.round(180000 - 15000 - earned));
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

  /** The cases as they were worked out before the spread could be chosen. */
  const shiftedByConstants = (appreciation: number, rent: number, cost: number): InvestmentScenarioInputs => ({
    ...PROFITABLE_INPUT,
    annualAppreciationPercent: PROFITABLE_INPUT.annualAppreciationPercent + appreciation,
    monthlyRent: PROFITABLE_INPUT.monthlyRent * (1 + rent / 100),
    annualMaintenancePercent: PROFITABLE_INPUT.annualMaintenancePercent * (1 + cost / 100),
    annualPropertyTaxPercent: PROFITABLE_INPUT.annualPropertyTaxPercent * (1 + cost / 100),
  });

  it("gives the original three cases with no spread, and with the standard one", () => {
    const original = {
      pessimistic: calculateInvestmentScenario(shiftedByConstants(PESSIMISTIC_APPRECIATION_DELTA_PP, PESSIMISTIC_RENT_DELTA_PCT, PESSIMISTIC_COST_DELTA_PCT)),
      base: calculateInvestmentScenario(PROFITABLE_INPUT),
      optimistic: calculateInvestmentScenario(shiftedByConstants(OPTIMISTIC_APPRECIATION_DELTA_PP, OPTIMISTIC_RENT_DELTA_PCT, OPTIMISTIC_COST_DELTA_PCT)),
    };
    expect(calculateScenarioCases(PROFITABLE_INPUT)).toStrictEqual(original);
    expect(calculateScenarioCases(PROFITABLE_INPUT, STANDARD_CASE_SPREAD)).toStrictEqual(original);
  });

  it("makes all three cases equal when the spread is zero", () => {
    const cases = calculateScenarioCases(PROFITABLE_INPUT, { appreciationPoints: 0, rentPercent: 0, costPercent: 0 });
    expect(cases.pessimistic).toStrictEqual(cases.base);
    expect(cases.optimistic).toStrictEqual(cases.base);
  });

  it("applies the chosen spread and never takes rent or costs below zero", () => {
    const chosen = scenarioCaseInputs(PROFITABLE_INPUT, "pessimistic", { appreciationPoints: 3, rentPercent: 10, costPercent: 20 });
    expect(chosen.annualAppreciationPercent).toBe(1);
    expect(chosen.monthlyRent).toBeCloseTo(2520, 6);
    expect(chosen.annualMaintenancePercent).toBeCloseTo(1.2, 6);

    const extreme = { appreciationPoints: 0, rentPercent: 150, costPercent: 150 };
    expect(scenarioCaseInputs(PROFITABLE_INPUT, "optimistic", extreme)).toMatchObject({ annualMaintenancePercent: 0, annualPropertyTaxPercent: 0 });
    expect(scenarioCaseInputs(PROFITABLE_INPUT, "pessimistic", extreme).monthlyRent).toBe(0);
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

describe("empty months, management and closing costs", () => {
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

  it("deducts empty months from rent, then management from the rent actually collected", () => {
    // 2,000 rent, 5% vacancy -> 1,900 collected; 10% management on 1,900 = 190
    const result = calculateInvestmentScenario({ ...BASE, vacancyPercent: 5, managementPercent: 10 });
    expect(result.monthlyCashFlow).toBeCloseTo(1710, 6);
  });

  it("adds closing costs to the cash invested", () => {
    const result = calculateInvestmentScenario({ ...BASE, closingCostPercent: 3 });
    expect(result.totalCashInvested).toBeCloseTo(309000, 6);
  });

  it("keeps ownership costs free of empty months and management (used by rent-vs-buy)", () => {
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

  it("describes the coefficient as the user's figure, never as history", () => {
    for (const coefficient of [0.5, 1.0, 1.5]) {
      const text = calculateMicroMarketSensitivity(coefficient, 7, 0.1).interpretation;
      expect(text).not.toMatch(/historically/i);
      expect(text).toMatch(/your own guess/i);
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

describe("rent growth and cost inflation", () => {
  // Bought for cash (no mortgage), no vacancy or management, HOA the only
  // running cost: every year is rent minus $1,200 and can be added up by hand.
  const CASH_BUY: InvestmentScenarioInputs = {
    purchasePrice: 200000,
    renovationBudget: 0,
    interestRatePercent: 6,
    loanTermYears: 30,
    downPaymentPercent: 100,
    monthlyRent: 1000,
    annualHoa: 1200,
    annualInsurance: 0,
    annualMaintenancePercent: 0,
    annualPropertyTaxPercent: 0,
    sellingCostPercent: 0,
    holdingYears: 2,
    annualAppreciationPercent: 0,
  };

  // Half borrowed at 0% over 10 years: $100,000 / 120 payments = $10,000 a year.
  const FINANCED: InvestmentScenarioInputs = {
    ...CASH_BUY,
    interestRatePercent: 0,
    loanTermYears: 10,
    downPaymentPercent: 50,
    vacancyPercent: 10,
    managementPercent: 10,
  };

  const INPUT_SETS: InvestmentScenarioInputs[] = [
    CASH_BUY,
    FINANCED,
    toInvestmentScenarioInputsWithoutGrowth(DEFAULT_ASSUMPTIONS),
    { ...FINANCED, interestRatePercent: 6.5, loanTermYears: 30, holdingYears: 7, annualAppreciationPercent: 4.2, closingCostPercent: 3, renovationBudget: 15000 },
    { ...FINANCED, loanTermYears: 3, holdingYears: 12.5, annualInsurance: 1800, annualMaintenancePercent: 1, annualPropertyTaxPercent: 1.1 },
  ];

  function toInvestmentScenarioInputsWithoutGrowth(a: typeof DEFAULT_ASSUMPTIONS): InvestmentScenarioInputs {
    return {
      purchasePrice: a.homeValue, renovationBudget: a.renovationBudget, interestRatePercent: a.interestRatePercent,
      loanTermYears: a.loanTermYears, downPaymentPercent: a.downPaymentPercent, monthlyRent: a.monthlyRent, annualHoa: a.annualHoa,
      annualInsurance: a.annualInsurance, annualMaintenancePercent: a.annualMaintenancePercent,
      annualPropertyTaxPercent: a.annualPropertyTaxPercent, sellingCostPercent: a.sellingCostPercent, holdingYears: a.holdingYears,
      annualAppreciationPercent: a.annualAppreciationPercent, vacancyPercent: a.vacancyPercent, managementPercent: a.managementPercent,
      closingCostPercent: a.closingCostPercent,
    };
  }

  it("gives bit-for-bit the same output with the two rates omitted and with both at 0", () => {
    for (const inputs of INPUT_SETS) {
      // Arrange
      const atZero = { ...inputs, annualRentGrowthPercent: 0, annualCostInflationPercent: 0 };

      // Act
      const omitted = calculateInvestmentScenario(inputs);
      const zero = calculateInvestmentScenario(atZero);

      // Assert: toStrictEqual on numbers is Object.is, so no rounding is forgiven.
      expect(zero).toStrictEqual(omitted);
      expect(calculateScenarioCases(atZero)).toStrictEqual(calculateScenarioCases(inputs));
    }
  });

  it("keeps the original constant-rent formula for cumulative cash flow when both rates are 0", () => {
    for (const inputs of INPUT_SETS) {
      const result = calculateInvestmentScenario({ ...inputs, annualRentGrowthPercent: 0, annualCostInflationPercent: 0 });
      const financing = calculateFinancing({
        purchasePrice: inputs.purchasePrice, interestRatePercent: inputs.interestRatePercent, loanTermYears: inputs.loanTermYears,
        downPaymentPercent: inputs.downPaymentPercent, annualHoa: inputs.annualHoa, annualInsurance: inputs.annualInsurance,
        annualMaintenancePercent: inputs.annualMaintenancePercent, annualPropertyTaxPercent: inputs.annualPropertyTaxPercent,
        monthlyRentalEstimate: inputs.monthlyRent, vacancyPercent: inputs.vacancyPercent, managementPercent: inputs.managementPercent,
      });
      const paymentsSaved = financing.monthlyMortgagePayment * 12 * Math.max(0, inputs.holdingYears - inputs.loanTermYears);

      expect(result.cumulativeCashFlow).toBeCloseTo(financing.monthlyRentalYield * 12 * inputs.holdingYears + paymentsSaved, 6);
    }
  });

  it("the shared figures start with both rates at 0 and pass them to the engine", () => {
    expect(DEFAULT_ASSUMPTIONS.annualRentGrowthPercent).toBe(0);
    expect(DEFAULT_ASSUMPTIONS.annualCostInflationPercent).toBe(0);
    expect(toInvestmentScenarioInputs({ ...DEFAULT_ASSUMPTIONS, annualRentGrowthPercent: 3, annualCostInflationPercent: 2 })).toMatchObject({
      annualRentGrowthPercent: 3,
      annualCostInflationPercent: 2,
    });
  });

  it("compounds rent by rent growth: 2 years at 3% on a cash purchase", () => {
    // Year 1: 12,000 rent - 1,200 HOA = 10,800. Year 2: 12,360 - 1,200 = 11,160. Total 21,960.
    const result = calculateInvestmentScenario({ ...CASH_BUY, annualRentGrowthPercent: 3 });

    expect(result.cumulativeCashFlow).toBeCloseTo(21960, 6);
  });

  it("compounds running costs by cost inflation, empty months and management with the rent, and holds the mortgage fixed", () => {
    // Rent collected: 1,000 x 0.9 (vacancy) x 0.9 (management) = 810/mo = 9,720 a year.
    // Year 1: 9,720 - 1,200 - 10,000 mortgage = -1,480.
    // Year 2: 9,720 x 1.05 = 10,206; 1,200 x 1.02 = 1,224; 10,206 - 1,224 - 10,000 = -1,018.
    // Total -2,498.
    const result = calculateInvestmentScenario({ ...FINANCED, annualRentGrowthPercent: 5, annualCostInflationPercent: 2 });

    expect(result.cumulativeCashFlow).toBeCloseTo(-2498, 6);
  });

  it("stops the mortgage at the end of the loan term while rent keeps growing", () => {
    // 1-year loan at 0%: 100,000 repaid in year 1 only. 3 years at 10% rent growth, vacancy and management off.
    // Rent: 12,000 + 13,200 + 14,520 = 39,720. HOA: 3 x 1,200 = 3,600. Mortgage: 100,000. Total -63,880.
    const inputs = { ...FINANCED, vacancyPercent: 0, managementPercent: 0, loanTermYears: 1, holdingYears: 3, annualRentGrowthPercent: 10 };

    const result = calculateInvestmentScenario(inputs);

    expect(result.cumulativeCashFlow).toBeCloseTo(-63880, 6);
  });

  it("counts a final part-year for the share of it that is held", () => {
    // 1.5 years at 10% rent growth: year 1 in full (12,000 - 1,200), then half of year 2 (13,200 - 1,200) / 2 = 6,000.
    const result = calculateInvestmentScenario({ ...CASH_BUY, holdingYears: 1.5, annualRentGrowthPercent: 10 });

    expect(result.cumulativeCashFlow).toBeCloseTo(16800, 6);
  });

  it("leaves the year-one figures alone and carries the growth into net profit and ROI", () => {
    const flat = calculateInvestmentScenario(FINANCED);

    const growing = calculateInvestmentScenario({ ...FINANCED, annualRentGrowthPercent: 5, annualCostInflationPercent: 2 });

    expect(growing.monthlyCashFlow).toBe(flat.monthlyCashFlow);
    expect(growing.annualCashFlow).toBe(flat.annualCashFlow);
    expect(growing.cashOnCashReturnPercent).toBe(flat.cashOnCashReturnPercent);
    expect(growing.breakevenYears).toBe(flat.breakevenYears);
    expect(growing.netSaleProceedsAtExit).toBe(flat.netSaleProceedsAtExit);
    expect(growing.netProfit - flat.netProfit).toBeCloseTo(growing.cumulativeCashFlow - flat.cumulativeCashFlow, 6);
    expect(growing.roiPercent).toBeCloseTo((growing.netProfit / (growing.totalCashInvested + growing.cashAddedLater)) * 100, 6);
  });

  it("cost inflation alone lowers cumulative cash flow and falling rent lowers it too", () => {
    const flat = calculateInvestmentScenario(FINANCED).cumulativeCashFlow;

    expect(calculateInvestmentScenario({ ...FINANCED, annualCostInflationPercent: 4 }).cumulativeCashFlow).toBeLessThan(flat);
    expect(calculateInvestmentScenario({ ...FINANCED, annualRentGrowthPercent: -4 }).cumulativeCashFlow).toBeLessThan(flat);
  });

  it("does not change the inputs it is given", () => {
    const inputs = Object.freeze({ ...FINANCED, annualRentGrowthPercent: 5, annualCostInflationPercent: 2 });

    expect(() => calculateInvestmentScenario(inputs)).not.toThrow();
  });

  it("carries both rates into the optimistic and pessimistic cases unchanged", () => {
    const inputs = { ...FINANCED, annualRentGrowthPercent: 5, annualCostInflationPercent: 2 };

    expect(scenarioCaseInputs(inputs, "pessimistic")).toMatchObject({ annualRentGrowthPercent: 5, annualCostInflationPercent: 2 });
    expect(scenarioCaseInputs(inputs, "optimistic")).toMatchObject({ annualRentGrowthPercent: 5, annualCostInflationPercent: 2 });
  });
});

describe("figures saved before rent growth and cost inflation existed", () => {
  const { annualRentGrowthPercent: _growth, annualCostInflationPercent: _inflation, ...OLD_SHAPE } = { ...DEFAULT_ASSUMPTIONS, monthlyRent: 2750, holdingYears: 9 };
  void _growth;
  void _inflation;

  it("load with both rates at 0, never NaN or undefined", () => {
    const loaded = parseStoredAssumptions(JSON.stringify(OLD_SHAPE));

    expect(loaded).toEqual({ ...DEFAULT_ASSUMPTIONS, monthlyRent: 2750, holdingYears: 9 });
    expect(loaded?.annualRentGrowthPercent).toBe(0);
    expect(loaded?.annualCostInflationPercent).toBe(0);
  });

  it("replace a saved rate that is not a finite number with 0", () => {
    const loaded = parseStoredAssumptions(JSON.stringify({ ...OLD_SHAPE, annualRentGrowthPercent: null, annualCostInflationPercent: "3" }));

    expect(loaded?.annualRentGrowthPercent).toBe(0);
    expect(loaded?.annualCostInflationPercent).toBe(0);
  });

  it("produce the same scenario as before the rates existed", () => {
    const loaded = parseStoredAssumptions(JSON.stringify(OLD_SHAPE));
    const { annualRentGrowthPercent: _g, annualCostInflationPercent: _c, ...inputsWithoutRates } = toInvestmentScenarioInputs({ ...DEFAULT_ASSUMPTIONS, monthlyRent: 2750, holdingYears: 9 });
    void _g;
    void _c;

    const result = calculateInvestmentScenario(toInvestmentScenarioInputs(loaded ?? DEFAULT_ASSUMPTIONS));

    expect(Number.isFinite(result.cumulativeCashFlow)).toBe(true);
    expect(result).toStrictEqual(calculateInvestmentScenario(inputsWithoutRates));
  });

  it("a saved scenario without the rates still loads, with both at 0", () => {
    const stored = [{ id: "scenario-1", name: "Old plan", assumptions: OLD_SHAPE }];

    const scenarios = parseSavedScenarios(stored);

    expect(scenarios).toHaveLength(1);
    expect(scenarios[0].assumptions).toEqual({ ...DEFAULT_ASSUMPTIONS, monthlyRent: 2750, holdingYears: 9 });
  });

  it("a saved scenario missing an original input is still dropped", () => {
    const { monthlyRent: _rent, ...withoutRent } = OLD_SHAPE;
    void _rent;

    expect(parseSavedScenarios([{ id: "scenario-1", name: "Broken", assumptions: withoutRent }])).toEqual([]);
  });
});

describe("comparables with no size filled in", () => {
  const comp = (salePrice: number, sqft: number, included = true) => ({ id: `${salePrice}-${sqft}`, addressLabel: "1 A St", salePrice, sqft, daysOnMarket: null, distanceMiles: null, saleDate: "", included });

  it("are left out, and the estimate from the others stays the same", () => {
    // $200 and $300 per sq ft average $250, times 2,000 sq ft.
    const sized = [comp(200000, 1000), comp(600000, 2000)];

    expect(recalculateEstimateFromComps(sized, 2000)).toBe(500000);
    expect(recalculateEstimateFromComps([...sized, comp(450000, 0)], 2000)).toBe(500000);
  });

  it("give no estimate when no ticked comparable has a size", () => {
    expect(recalculateEstimateFromComps([comp(450000, 0), comp(200000, 1000, false)], 2000)).toBeNull();
    expect(missingSizeNote([comp(450000, 0), comp(200000, 1000, false)])).toContain("no estimate is shown");
  });

  it("are mentioned to the agent, and nothing is said when every size is known", () => {
    expect(missingSizeNote([comp(200000, 1000), comp(450000, 0)])).toBe("1 ticked comparable has no size listed, so it is left out of the estimate.");
    expect(missingSizeNote([comp(200000, 1000)])).toBeNull();
    expect(missingSizeNote([])).toBeNull();
  });
});
