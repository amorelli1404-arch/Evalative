/**
 * lib/purchaseCosts.ts
 *
 * The cash needed on the day of purchase, line by line: the down payment, the
 * closing costs and the renovation budget, each with its share of the total.
 * Every amount comes from calculateAcquisitionCosts, so the total here IS
 * its totalCapitalRequired -- the same "capital required" shown everywhere
 * else. Nothing is looked up or assumed: there is no tax table or fee
 * schedule behind the closing costs, only the percentage the user typed.
 */

import type { PropertyAssumptions } from "./premiumTypes";
import { calculateAcquisitionCosts, type AcquisitionInput } from "./workspaceAnalytics";

export type PurchaseCostKey = "deposit" | "closing_costs" | "renovation";

export interface PurchaseCostLine {
  key: PurchaseCostKey;
  label: string;
  /** How the amount was arrived at, e.g. "20% of the purchase price". */
  basis: string;
  amount: number;
  /** This line's share of the total cash needed, 0-100. Null when the total is zero. */
  sharePercent: number | null;
  /**
   * False when the input behind the line is still at zero because nothing
   * has been entered. Only closing costs can be: every purchase has some,
   * so a 0% there is a missing figure, not a cost of $0.
   */
  isEntered: boolean;
}

export interface PurchaseCostBreakdown {
  lines: PurchaseCostLine[];
  /** Down payment + closing costs + renovation. Equal to calculateAcquisitionCosts(...).totalCapitalRequired. */
  totalCashNeeded: number;
  /** False while closing costs are not entered: the total then leaves them out and is a minimum. */
  isComplete: boolean;
}

const PERCENT = 100;

function share(amount: number, total: number): number | null {
  return total > 0 ? (amount / total) * PERCENT : null;
}

/** The cash needed at purchase, itemized. Pure: the input is not changed. */
export function itemisePurchaseCosts(input: AcquisitionInput): PurchaseCostBreakdown {
  const costs = calculateAcquisitionCosts(input);
  const total = costs.totalCapitalRequired;
  const hasClosingCosts = input.closingCostPercent > 0;
  const lines: PurchaseCostLine[] = [
    {
      key: "deposit",
      label: "Down payment",
      basis: `${input.downPaymentPercent}% of the purchase price`,
      amount: costs.downPayment,
      sharePercent: share(costs.downPayment, total),
      isEntered: true,
    },
    {
      key: "closing_costs",
      label: "Closing costs",
      basis: hasClosingCosts ? `${input.closingCostPercent}% of the purchase price` : "Not entered yet",
      amount: costs.closingCosts,
      sharePercent: hasClosingCosts ? share(costs.closingCosts, total) : null,
      isEntered: hasClosingCosts,
    },
    {
      key: "renovation",
      label: "Renovation budget",
      basis: "Paid in cash at purchase, not added to the loan",
      amount: costs.renovationBudget,
      sharePercent: share(costs.renovationBudget, total),
      isEntered: true,
    },
  ];
  return { lines, totalCashNeeded: total, isComplete: hasClosingCosts };
}

/** The same breakdown straight from the shared assumptions. */
export function purchaseCostsFromAssumptions(assumptions: PropertyAssumptions): PurchaseCostBreakdown {
  return itemisePurchaseCosts({
    purchasePrice: assumptions.homeValue,
    downPaymentPercent: assumptions.downPaymentPercent,
    closingCostPercent: assumptions.closingCostPercent,
    renovationBudget: assumptions.renovationBudget,
  });
}
