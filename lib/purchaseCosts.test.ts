import { describe, expect, test } from "vitest";
import { DEFAULT_ASSUMPTIONS, calculateInvestmentScenario, toInvestmentScenarioInputs } from "./premiumTypes";
import { itemisePurchaseCosts, purchaseCostsFromAssumptions } from "./purchaseCosts";
import { calculateAcquisitionCosts, type AcquisitionInput } from "./workspaceAnalytics";

const PURCHASE: AcquisitionInput = { purchasePrice: 400000, downPaymentPercent: 20, closingCostPercent: 3, renovationBudget: 8000 };

const INPUT_SETS: AcquisitionInput[] = [
  PURCHASE,
  { purchasePrice: 425000, downPaymentPercent: 20, closingCostPercent: 0, renovationBudget: 0 },
  { purchasePrice: 318500, downPaymentPercent: 12.5, closingCostPercent: 2.75, renovationBudget: 21350 },
  { purchasePrice: 250000, downPaymentPercent: 100, closingCostPercent: 4, renovationBudget: 0 },
  { purchasePrice: 250000, downPaymentPercent: 0, closingCostPercent: 0, renovationBudget: 0 },
];

describe("itemisePurchaseCosts", () => {
  test("lists the deposit, closing costs and renovation with hand-checked amounts", () => {
    // 20% of 400,000 = 80,000; 3% of 400,000 = 12,000; renovation 8,000; total 100,000.
    const breakdown = itemisePurchaseCosts(PURCHASE);

    expect(breakdown.lines.map((line) => [line.key, line.amount])).toEqual([
      ["deposit", 80000],
      ["closing_costs", 12000],
      ["renovation", 8000],
    ]);
    expect(breakdown.totalCashNeeded).toBe(100000);
    expect(breakdown.isComplete).toBe(true);
  });

  test("gives each line its share of the total", () => {
    const breakdown = itemisePurchaseCosts(PURCHASE);

    expect(breakdown.lines.map((line) => line.sharePercent)).toEqual([80, 12, 8]);
  });

  test("totals exactly the capital required that calculateAcquisitionCosts reports", () => {
    for (const input of INPUT_SETS) {
      const breakdown = itemisePurchaseCosts(input);

      expect(breakdown.totalCashNeeded).toBe(calculateAcquisitionCosts(input).totalCapitalRequired);
    }
  });

  test("the lines add up to the total and the shares to 100%", () => {
    for (const input of INPUT_SETS.filter((set) => calculateAcquisitionCosts(set).totalCapitalRequired > 0)) {
      const breakdown = itemisePurchaseCosts(input);
      const entered = breakdown.lines.filter((line) => line.isEntered);

      expect(breakdown.lines.reduce((sum, line) => sum + line.amount, 0)).toBeCloseTo(breakdown.totalCashNeeded, 6);
      expect(entered.reduce((sum, line) => sum + (line.sharePercent ?? 0), 0)).toBeCloseTo(100, 6);
    }
  });

  test("marks closing costs as not entered at 0%, with no share, rather than a $0 fact", () => {
    const breakdown = itemisePurchaseCosts({ ...PURCHASE, closingCostPercent: 0 });
    const closing = breakdown.lines.find((line) => line.key === "closing_costs");

    expect(closing).toMatchObject({ isEntered: false, sharePercent: null, basis: "Not entered yet" });
    expect(breakdown.isComplete).toBe(false);
    expect(breakdown.totalCashNeeded).toBe(88000);
  });

  test("a zero renovation budget is a real zero, not a missing figure", () => {
    const breakdown = itemisePurchaseCosts({ ...PURCHASE, renovationBudget: 0 });
    const renovation = breakdown.lines.find((line) => line.key === "renovation");

    expect(renovation).toMatchObject({ isEntered: true, amount: 0, sharePercent: 0 });
  });

  test("gives no shares when no cash is needed at all", () => {
    const breakdown = itemisePurchaseCosts({ purchasePrice: 250000, downPaymentPercent: 0, closingCostPercent: 0, renovationBudget: 0 });

    expect(breakdown.totalCashNeeded).toBe(0);
    expect(breakdown.lines.every((line) => line.sharePercent === null)).toBe(true);
  });

  test("does not change its input", () => {
    const input = Object.freeze({ ...PURCHASE });

    expect(() => itemisePurchaseCosts(input)).not.toThrow();
    expect(input).toEqual(PURCHASE);
  });
});

describe("purchaseCostsFromAssumptions", () => {
  test("matches the cash invested the investment scenario uses", () => {
    const assumptions = { ...DEFAULT_ASSUMPTIONS, closingCostPercent: 2.5, renovationBudget: 12000 };

    const breakdown = purchaseCostsFromAssumptions(assumptions);

    expect(breakdown.totalCashNeeded).toBe(calculateInvestmentScenario(toInvestmentScenarioInputs(assumptions)).totalCashInvested);
  });

  test("the starting assumptions have no closing costs entered", () => {
    expect(purchaseCostsFromAssumptions(DEFAULT_ASSUMPTIONS).isComplete).toBe(false);
  });
});
