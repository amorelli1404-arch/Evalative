/**
 * lib/cashFlowSteps.ts
 *
 * One month's money as a waterfall: the rent, each cost taken off it in
 * turn, and what is left. It places amounts calculateFinancing has already
 * produced (lib/premiumTypes.ts) along one scale that always includes zero,
 * so a month that ends short is drawn past the zero line. No new figures.
 */

export type CashFlowStepKey = "rent" | "vacancy" | "management" | "runningCosts" | "mortgage" | "left";

export interface CashFlowAmounts {
  rent: number;
  /** Costs, each as a positive amount. */
  vacancy: number;
  management: number;
  /** Tax, insurance, HOA and maintenance. */
  runningCosts: number;
  mortgage: number;
}

export interface CashFlowStep {
  key: CashFlowStepKey;
  /** Signed: income and a surplus are positive, costs and a shortfall negative. */
  amount: number;
  /** Left edge and length of the bar, as shares of the scale (0 to 1). */
  start: number;
  length: number;
}

export interface CashFlowSteps {
  steps: CashFlowStep[];
  /** Where zero sits along the scale (0 to 1). */
  zero: number;
  left: number;
}

const COST_ORDER = ["vacancy", "management", "runningCosts", "mortgage"] as const;

/** Costs of nothing are left out: an empty bar would read as a figure that failed to load. */
export function buildCashFlowSteps(amounts: CashFlowAmounts): CashFlowSteps {
  const costs = COST_ORDER.filter((key) => amounts[key] > 0);
  const left = COST_ORDER.reduce((balance, key) => balance - amounts[key], amounts.rent);
  const min = Math.min(0, left);
  const span = Math.max(amounts.rent, 0) - min || 1;
  const share = (value: number) => (value - min) / span;
  const place = (key: CashFlowStepKey, amount: number, from: number, to: number): CashFlowStep => ({
    key,
    amount,
    start: share(Math.min(from, to)),
    length: Math.abs(to - from) / span,
  });

  const costSteps = costs.map((key, index) => {
    const before = costs.slice(0, index).reduce((balance, earlier) => balance - amounts[earlier], amounts.rent);
    return place(key, -amounts[key], before, before - amounts[key]);
  });
  return {
    steps: [place("rent", amounts.rent, 0, amounts.rent), ...costSteps, place("left", left, 0, left)],
    zero: share(0),
    left,
  };
}
