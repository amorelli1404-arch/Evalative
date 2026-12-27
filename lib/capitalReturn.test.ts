/**
 * lib/capitalReturn.test.ts
 *
 * Hand-checkable cases for the capital-vs-return summary and the snapshot's
 * equity and annual-return figures, plus reconciliation against the scenario
 * engine they are read from.
 */

import { describe, expect, test } from "vitest";
import { calculateDayOneEquity, estimateAnnualReturnPercent, summarizeCapitalReturn, type CapitalReturnScenario } from "./capitalReturn";
import { DEFAULT_ASSUMPTIONS, calculateInvestmentScenario, toInvestmentScenarioInputs } from "./premiumTypes";
import { calculateAcquisitionCosts } from "./workspaceAnalytics";

const PROFITABLE: CapitalReturnScenario = {
  totalCashInvested: 100000,
  cashAddedLater: 0,
  netSaleProceedsAtExit: 150000,
  cumulativeCashFlow: 50000,
  netProfit: 100000,
  roiPercent: 100,
};

describe("summarizeCapitalReturn", () => {
  test("splits what comes back into sale proceeds and rental cash flow over the years you keep it", () => {
    const summary = summarizeCapitalReturn(PROFITABLE, 10);

    expect(summary).not.toBeNull();
    expect(summary?.cashInvested).toBe(100000);
    expect(summary?.saleProceeds).toBe(150000);
    expect(summary?.rentalCashFlow).toBe(50000);
    expect(summary?.totalReturned).toBe(200000);
    expect(summary?.netProfit).toBe(100000);
    expect(summary?.roiPercent).toBe(100);
  });

  test("draws both bars on one scale set by the longer of them", () => {
    const summary = summarizeCapitalReturn(PROFITABLE, 10);

    expect(summary?.scaleMax).toBe(200000);
    expect(summary?.investedWidthPercent).toBe(50);
    expect(summary?.returnedWidthPercent).toBe(100);
    expect(summary?.segments).toEqual([
      { key: "sale_proceeds", amount: 150000, isDeduction: false, widthPercent: 75 },
      { key: "rental_cash_flow", amount: 50000, isDeduction: false, widthPercent: 25 },
    ]);
  });

  test("counts what the owner adds when the rent does not cover the costs as money put in", () => {
    const summary = summarizeCapitalReturn({ ...PROFITABLE, cumulativeCashFlow: -40000, cashAddedLater: 40000, netProfit: 10000, roiPercent: (10000 / 140000) * 100 }, 10);

    expect(summary?.cashAddedLater).toBe(40000);
    expect(summary?.rentalCashFlow).toBe(0);
    expect(summary?.totalReturned).toBe(150000);
    expect(summary?.scaleMax).toBe(150000);
    expect(summary?.returnedWidthPercent).toBe(100);
    expect(summary?.segments[1].isDeduction).toBe(false);
    expect(summary?.addedWidthPercent).toBeCloseTo((40000 / 150000) * 100, 6);
  });

  test("scales to the cash invested when less comes back than went in", () => {
    const summary = summarizeCapitalReturn({ ...PROFITABLE, netSaleProceedsAtExit: 60000, cumulativeCashFlow: 0, netProfit: -40000, roiPercent: -40 }, 5);

    expect(summary?.scaleMax).toBe(100000);
    expect(summary?.investedWidthPercent).toBe(100);
    expect(summary?.returnedWidthPercent).toBe(60);
  });

  test("keeps a loss larger than both the cash and the gains inside the scale", () => {
    const summary = summarizeCapitalReturn({ ...PROFITABLE, cumulativeCashFlow: -300000, netProfit: -250000, roiPercent: -250 }, 10);

    expect(summary?.scaleMax).toBe(300000);
    expect(summary?.segments.every((s) => s.widthPercent <= 100)).toBe(true);
  });

  test("returns a zero-length bar, not a negative one, when nothing comes back at all", () => {
    const summary = summarizeCapitalReturn({ ...PROFITABLE, netSaleProceedsAtExit: -20000, cumulativeCashFlow: -5000, netProfit: -125000, roiPercent: -125 }, 5);

    expect(summary?.totalReturned).toBe(-25000);
    expect(summary?.returnedWidthPercent).toBe(0);
    expect(summary?.segments.every((s) => s.isDeduction)).toBe(true);
  });

  test("is null when no cash is invested, the years you keep it is not positive, or a figure is not finite", () => {
    expect(summarizeCapitalReturn({ ...PROFITABLE, totalCashInvested: 0 }, 10)).toBeNull();
    expect(summarizeCapitalReturn({ ...PROFITABLE, totalCashInvested: -1 }, 10)).toBeNull();
    expect(summarizeCapitalReturn(PROFITABLE, 0)).toBeNull();
    expect(summarizeCapitalReturn({ ...PROFITABLE, netSaleProceedsAtExit: Number.NaN }, 10)).toBeNull();
    expect(summarizeCapitalReturn(PROFITABLE, Number.POSITIVE_INFINITY)).toBeNull();
  });

  test("reconciles with the scenario engine: returned minus invested is the reported net profit", () => {
    const inputs = toInvestmentScenarioInputs(DEFAULT_ASSUMPTIONS);
    const scenario = calculateInvestmentScenario(inputs);

    const summary = summarizeCapitalReturn(scenario, inputs.holdingYears);

    expect(summary).not.toBeNull();
    expect((summary?.totalReturned as number) - (summary?.cashInvested as number) - (summary?.cashAddedLater as number)).toBeCloseTo(scenario.netProfit, 6);
    expect(summary?.netProfit).toBe(scenario.netProfit);
    expect(summary?.roiPercent).toBe(scenario.roiPercent);
  });
});

describe("calculateDayOneEquity", () => {
  test("is the value estimate minus the loan, with its share of the value", () => {
    const equity = calculateDayOneEquity(450000, 340000);

    expect(equity).toEqual({ equity: 110000, estimatedValue: 450000, loanBalance: 340000, equitySharePercent: (110000 / 450000) * 100 });
  });

  test("equals the deposit when the estimate matches the price paid", () => {
    const acquisition = calculateAcquisitionCosts({ purchasePrice: 400000, downPaymentPercent: 25, closingCostPercent: 3, renovationBudget: 0 });

    expect(calculateDayOneEquity(400000, acquisition.loanAmount)?.equity).toBe(acquisition.downPayment);
  });

  test("is negative when more is owed than the home is estimated to be worth", () => {
    expect(calculateDayOneEquity(300000, 320000)?.equity).toBe(-20000);
  });

  test("is the whole value for a cash purchase", () => {
    expect(calculateDayOneEquity(300000, 0)).toMatchObject({ equity: 300000, equitySharePercent: 100 });
  });

  test("is null without a usable estimate or loan figure", () => {
    expect(calculateDayOneEquity(null, 340000)).toBeNull();
    expect(calculateDayOneEquity(0, 340000)).toBeNull();
    expect(calculateDayOneEquity(Number.NaN, 340000)).toBeNull();
    expect(calculateDayOneEquity(450000, Number.NaN)).toBeNull();
    expect(calculateDayOneEquity(450000, -1)).toBeNull();
  });
});

describe("estimateAnnualReturnPercent", () => {
  test("is the scenario's own yearly return on your cash, unchanged", () => {
    const scenario = calculateInvestmentScenario(toInvestmentScenarioInputs(DEFAULT_ASSUMPTIONS));

    expect(estimateAnnualReturnPercent(scenario)).toBe(scenario.cashOnCashReturnPercent);
  });

  test("can be negative when rent does not cover the costs", () => {
    expect(estimateAnnualReturnPercent({ cashOnCashReturnPercent: -2.1, totalCashInvested: 85000 })).toBe(-2.1);
  });

  test("is null when no cash is invested, as the engine itself reports", () => {
    const scenario = calculateInvestmentScenario({ ...toInvestmentScenarioInputs(DEFAULT_ASSUMPTIONS), downPaymentPercent: 0 });

    expect(scenario.cashOnCashReturnPercent).toBeNull();
    expect(estimateAnnualReturnPercent(scenario)).toBeNull();
  });

  test("is null when the figure is not a finite number", () => {
    expect(estimateAnnualReturnPercent({ cashOnCashReturnPercent: Number.NaN, totalCashInvested: 85000 })).toBeNull();
  });
});
