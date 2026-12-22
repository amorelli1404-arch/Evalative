/**
 * lib/valuePath.ts
 *
 * Ten years ahead for one home, from what is known about it today: its value
 * at one steady rate of growth, what is left of it after the loan, and its
 * cash flow added up. Simple on purpose, so it can be explained in a
 * sentence. It is an illustration, never a forecast, and a line that would
 * need a figure nobody has is null.
 */

import { calculateRemainingLoanBalance } from "./premiumTypes";

export const PATH_YEARS = 10;

export interface ValuePathInput {
  value: number;
  /** Null when what is owed is not known. */
  equity: number | null;
  /** Null when the rent or the costs are not known. */
  monthlyCashFlow: number | null;
  growthPercent: number;
  interestRatePercent: number;
  /** Years the loan is taken to have left. */
  loanTermYears: number;
}

export interface ValuePath {
  /** 0 is today. */
  years: number[];
  value: number[];
  equity: number[] | null;
  cashFlow: number[] | null;
}

export function projectValuePath(input: ValuePathInput, yearsAhead: number = PATH_YEARS): ValuePath {
  const years = Array.from({ length: yearsAhead + 1 }, (_, year) => year);
  const value = years.map((year) => input.value * (1 + input.growthPercent / 100) ** year);
  const { equity, monthlyCashFlow } = input;
  const owed = equity === null ? 0 : Math.max(0, input.value - equity);
  return {
    years,
    value,
    equity: equity === null ? null : years.map((year, index) => value[index] - (owed === 0 ? 0 : calculateRemainingLoanBalance(owed, input.interestRatePercent, input.loanTermYears, year))),
    cashFlow: monthlyCashFlow === null ? null : years.map((year) => monthlyCashFlow * 12 * year),
  };
}

/** The share of the home's value that is the owner's, 0 to 100. Null without a value or a loan figure. */
export function ownedShare(value: number | null, equity: number | null): number | null {
  if (value === null || equity === null || value <= 0) return null;
  return Math.min(100, Math.max(0, (equity / value) * 100));
}
