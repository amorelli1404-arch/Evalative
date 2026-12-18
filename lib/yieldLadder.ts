/**
 * lib/yieldLadder.ts
 *
 * How the gross rental yield becomes the cap rate: each cost taken off in
 * turn, every figure as a percentage of the purchase price so the steps add
 * up. It only re-expresses amounts calculateYieldMetrics has already worked
 * out (lib/workspaceAnalytics.ts) -- no new assumptions.
 *
 * Also sets the cap rate beside what the loan costs each year (payments as a
 * share of the amount borrowed, sometimes called the mortgage constant).
 * When the property earns less than the loan costs, borrowing lowers the
 * return on the cash put in; when it earns more, borrowing raises it.
 */

export interface YieldLadderInput {
  purchasePrice: number;
  annualRent: number;
  vacancyLossAnnual: number;
  managementAnnual: number;
  annualOperatingCosts: number;
  noiAnnual: number;
  annualDebtService: number;
  loanAmount: number;
}

export interface YieldStep {
  key: "gross" | "vacancy" | "management" | "running" | "capRate";
  kind: "total" | "deduction";
  /** Size of the step, in percentage points of the purchase price. Always positive for a deduction. */
  percent: number;
  /** Where the bar runs from and to on the percent axis (start <= end, except a negative total). */
  start: number;
  end: number;
}

export type LeverageReading = "positive" | "negative" | "neutral";

export interface YieldLadder {
  steps: YieldStep[];
  /** Yearly loan payments / loan amount, as a percentage; null with no loan. */
  loanCostPercent: number | null;
  leverage: LeverageReading | null;
}

/** Cap rate and loan cost closer than this (percentage points) are called level rather than better or worse. */
export const LEVERAGE_NEUTRAL_BAND_PCT = 0.25;

export function buildYieldLadder(input: YieldLadderInput): YieldLadder | null {
  if (input.purchasePrice <= 0 || input.annualRent <= 0) return null;
  const share = (amount: number) => (amount / input.purchasePrice) * 100;

  const gross = share(input.annualRent);
  const steps: YieldStep[] = [{ key: "gross", kind: "total", percent: gross, start: 0, end: gross }];

  const deductions: { key: YieldStep["key"]; amount: number }[] = [
    { key: "vacancy", amount: input.vacancyLossAnnual },
    { key: "management", amount: input.managementAnnual },
    { key: "running", amount: input.annualOperatingCosts },
  ];
  let level = gross;
  for (const deduction of deductions) {
    if (deduction.amount <= 0) continue;
    const percent = share(deduction.amount);
    steps.push({ key: deduction.key, kind: "deduction", percent, start: level - percent, end: level });
    level -= percent;
  }

  const capRate = share(input.noiAnnual);
  steps.push({ key: "capRate", kind: "total", percent: capRate, start: 0, end: capRate });

  const hasLoan = input.loanAmount > 0 && input.annualDebtService > 0;
  const loanCostPercent = hasLoan ? (input.annualDebtService / input.loanAmount) * 100 : null;
  return { steps, loanCostPercent, leverage: loanCostPercent === null ? null : readLeverage(capRate, loanCostPercent) };
}

function readLeverage(capRatePercent: number, loanCostPercent: number): LeverageReading {
  const gap = capRatePercent - loanCostPercent;
  if (Math.abs(gap) <= LEVERAGE_NEUTRAL_BAND_PCT) return "neutral";
  return gap > 0 ? "positive" : "negative";
}
