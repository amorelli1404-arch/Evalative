/**
 * lib/dealAnalysis.ts
 *
 * The figures an investor asks for first, read from the calculators the rest
 * of the workspace uses (lib/premiumTypes.ts, lib/workspaceAnalytics.ts), the
 * rent at which the property pays for itself, and what happens to all of them
 * when the price, the rent or the mortgage rate is different.
 *
 * Operating income, cap rate, cash flow and cash-on-cash are first-year
 * figures. The total return covers the whole hold and counts every dollar the
 * owner puts in: at the start, and later in years the rent falls short.
 */

import { calculateFinancing, calculateInvestmentScenario, toFinancingInputs, toInvestmentScenarioInputs, type PropertyAssumptions } from "./premiumTypes";
import { calculateYieldMetrics } from "./workspaceAnalytics";

const FULL = 100;

export interface DealFigures {
  /** First-year rent collected, less management and running costs, before the mortgage. */
  noiAnnual: number;
  /** Operating income over the price. Null without a price. */
  capRatePercent: number | null;
  monthlyCashFlow: number;
  annualCashFlow: number;
  /** First-year cash flow over the cash paid at the start. Null when none is paid. */
  cashOnCashPercent: number | null;
  /** The monthly rent at which the first year's cash flow is zero. Null when no part of the rent would be kept. */
  breakEvenRent: number | null;
  cashAtStart: number;
  /** The owner's own money added in years the rent does not cover the costs. */
  cashAddedLater: number;
  netProfit: number;
  /** Profit over all the money put in, start and later. Null when none is paid at the start. */
  totalReturnPercent: number | null;
}

/** Said wherever a return on the money put in cannot be worked out. */
export const NO_CASH_NOTE = "No money is paid at the start, so there is no return on it to measure.";

export const hasLoan = (assumptions: PropertyAssumptions): boolean => calculateFinancing(toFinancingInputs(assumptions)).loanAmount > 0;

/** Every cost of a month, the mortgage included, over the share of the rent that is left after empty months and management. */
export function breakEvenRent(assumptions: PropertyAssumptions): number | null {
  const { totalMonthlyCost } = calculateFinancing(toFinancingInputs(assumptions));
  const keptShare = (1 - assumptions.vacancyPercent / FULL) * (1 - assumptions.managementPercent / FULL);
  return keptShare > 0 && Number.isFinite(totalMonthlyCost) ? totalMonthlyCost / keptShare : null;
}

export function dealFigures(assumptions: PropertyAssumptions): DealFigures {
  const scenario = calculateInvestmentScenario(toInvestmentScenarioInputs(assumptions));
  const yields = calculateYieldMetrics(toFinancingInputs(assumptions));
  return {
    noiAnnual: yields.noiAnnual,
    capRatePercent: assumptions.homeValue > 0 ? yields.capRatePercent : null,
    monthlyCashFlow: scenario.monthlyCashFlow,
    annualCashFlow: scenario.annualCashFlow,
    cashOnCashPercent: scenario.cashOnCashReturnPercent,
    breakEvenRent: breakEvenRent(assumptions),
    cashAtStart: scenario.totalCashInvested,
    cashAddedLater: scenario.cashAddedLater,
    netProfit: scenario.netProfit,
    totalReturnPercent: scenario.roiPercent,
  };
}

// ---------------------------------------------------------------------------
// What if one of the three is different
// ---------------------------------------------------------------------------

export const SENSITIVITY_KEYS = ["price", "rent", "rate"] as const;
export type SensitivityKey = (typeof SENSITIVITY_KEYS)[number];

interface Sensitivity {
  label: string;
  field: "homeValue" | "monthlyRent" | "interestRatePercent";
  /** Percent of the figure, or for the rate percentage points added to it. */
  steps: readonly number[];
  /** What else moves with it, in words. */
  note: string;
}

export const SENSITIVITY: Record<SensitivityKey, Sensitivity> = {
  price: { label: "Price", field: "homeValue", steps: [-10, -5, 0, 5, 10], note: "The loan, property tax, maintenance and the value when it is sold are worked out from the price, so they move with it." },
  rent: { label: "Rent", field: "monthlyRent", steps: [-10, -5, 0, 5, 10], note: "The allowance for empty months and the management fee move with the rent." },
  rate: { label: "Mortgage rate", field: "interestRatePercent", steps: [-1, -0.5, 0, 0.5, 1], note: "Only the mortgage payment and the loan left at the end change." },
};

export interface SensitivityRow {
  /** 0 is the figure in use. */
  step: number;
  /** The price, rent or rate of this row. */
  value: number;
  figures: DealFigures;
}

/** Each step worked out in full with every other figure left as it is. A rate below zero is left out, and there are no steps of a figure that is not there. */
export function sensitivityRows(assumptions: PropertyAssumptions, key: SensitivityKey): SensitivityRow[] {
  const { field, steps } = SENSITIVITY[key];
  const current = assumptions[field];
  const isUsed = key === "rate" ? hasLoan(assumptions) : current > 0;
  if (!isUsed) return [];
  return steps.flatMap((step) => {
    const value = key === "rate" ? current + step : current * (1 + step / FULL);
    return value < 0 ? [] : [{ step, value, figures: dealFigures({ ...assumptions, [field]: value }) }];
  });
}

/** Said in place of a table with nothing to vary. */
export const NOTHING_TO_VARY: Record<SensitivityKey, string> = {
  price: "Enter the price to see what a different one would do.",
  rent: "Enter the rent to see what a different one would do.",
  rate: "No loan is used, so the mortgage rate changes nothing.",
};

/** "5% lower", "0.5 points higher", or "In use". */
export function stepLabel(key: SensitivityKey, step: number): string {
  if (step === 0) return "In use";
  const size = Math.abs(step);
  const amount = key === "rate" ? `${size} ${size === 1 ? "point" : "points"}` : `${size}%`;
  return `${amount} ${step > 0 ? "higher" : "lower"}`;
}
