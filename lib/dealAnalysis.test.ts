/**
 * lib/dealAnalysis.test.ts
 *
 * One example worked out by hand, line by line in the comments, for every
 * figure the Deal Analyzer shows.
 */

import { describe, expect, test } from "vitest";
import { breakEvenRent, dealFigures, sensitivityRows } from "./dealAnalysis";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";

/** $200,000, a quarter down, $150,000 borrowed at 6% over 30 years: $899.33 a month. */
const EXAMPLE: PropertyAssumptions = {
  ...DEFAULT_ASSUMPTIONS,
  homeValue: 200_000, downPaymentPercent: 25, interestRatePercent: 6, loanTermYears: 30, closingCostPercent: 3, renovationBudget: 4_000,
  monthlyRent: 2_000, vacancyPercent: 5, managementPercent: 10,
  annualPropertyTaxPercent: 1.2, annualInsurance: 1_200, annualHoa: 600, annualMaintenancePercent: 1,
  annualRentGrowthPercent: 0, annualCostInflationPercent: 0, annualAppreciationPercent: 0, holdingYears: 2, sellingCostPercent: 0,
};

describe("the figures of a deal", () => {
  test("first-year income, cap rate, cash flow, cash-on-cash and break-even rent match the hand-worked example", () => {
    const deal = dealFigures(EXAMPLE);

    // Rent 24,000 less 5% empty = 22,800. Less management 2,280, tax 2,400, insurance 1,200, HOA 600 and maintenance 2,000 = 14,320.
    expect(deal.noiAnnual).toBeCloseTo(14_320, 2);
    // 14,320 / 200,000
    expect(deal.capRatePercent).toBeCloseTo(7.16, 4);
    // 14,320 less 12 payments of 899.3258 = 3,528.09 a year
    expect(deal.annualCashFlow).toBeCloseTo(3_528.09, 1);
    expect(deal.monthlyCashFlow).toBeCloseTo(294.01, 1);
    // 50,000 down + 6,000 closing + 4,000 renovation
    expect(deal.cashAtStart).toBeCloseTo(60_000, 2);
    expect(deal.cashOnCashPercent).toBeCloseTo(5.88, 2);
    // (6,200 / 12 + 899.3258) / (0.95 x 0.90)
    expect(deal.breakEvenRent).toBeCloseTo(1_656.13, 1);
    expect(dealFigures({ ...EXAMPLE, monthlyRent: deal.breakEvenRent as number }).monthlyCashFlow).toBeCloseTo(0, 6);
  });

  test("the total return counts what the owner adds in years the rent falls short", () => {
    const deal = dealFigures({ ...EXAMPLE, monthlyRent: 1_000, vacancyPercent: 0, managementPercent: 0 });

    // Costs 516.6667 + 899.3258 = 1,415.99 a month against 1,000: 415.99 short, for 24 months.
    expect(deal.cashAddedLater).toBeCloseTo(9_983.82, 0);
    // Sold for 200,000 with 146,202 still owed: 53,798 back, against 60,000 and 9,984 put in.
    expect(deal.netProfit).toBeCloseTo(-16_186, -1);
    expect(deal.totalReturnPercent).toBeCloseTo((-16_186 / 69_984) * 100, 1);
  });

  test("a different price, rent or rate is worked out in full, and what cannot be known is left out", () => {
    const rate = sensitivityRows(EXAMPLE, "rate");
    // At 7% the payment is 997.95: 1,193.33 less 997.95
    expect(rate.find(({ step }) => step === 1)?.figures.monthlyCashFlow).toBeCloseTo(195.38, 1);
    // 10% less rent: 21,600 x 0.95 x 0.90 less 6,200 = 12,268
    expect(sensitivityRows(EXAMPLE, "rent")[0].figures.noiAnnual).toBeCloseTo(12_268, 2);
    // 10% off the price: tax and maintenance fall by 440, so 14,760 on 180,000
    expect(sensitivityRows(EXAMPLE, "price")[0].figures.capRatePercent).toBeCloseTo(8.2, 4);
    expect(sensitivityRows({ ...EXAMPLE, interestRatePercent: 0.5 }, "rate").map(({ step }) => step)).toEqual([-0.5, 0, 0.5, 1]);

    expect(breakEvenRent({ ...EXAMPLE, vacancyPercent: 100 })).toBeNull();
    expect(dealFigures({ ...EXAMPLE, homeValue: 0 }).capRatePercent).toBeNull();
  });
});
