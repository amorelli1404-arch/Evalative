/**
 * lib/homeStatement.ts
 *
 * The plain sum behind one home: what it is worth, less what is owed, equals
 * what is the owner's; and today's value against the price they paid. A line
 * that would need a figure nobody has is null, never zero.
 */

import type { PropertyRecord } from "./propertyRecords";
import { roundEstimate } from "./workspaceAnalytics";

const PERCENT = 100;

export interface HomeStatement {
  value: number | null;
  owed: number | null;
  /** Below zero when more is owed than the home is worth. */
  yours: number | null;
  paid: number | null;
  /** Today's value less the price paid. */
  change: { amount: number; percent: number } | null;
}

/** An estimate is rounded first, so the figures shown add up and claim no more precision than it has. */
export function homeStatement({ status, value: recorded, equity, purchasePrice }: Pick<PropertyRecord, "status" | "value" | "equity" | "purchasePrice">): HomeStatement {
  const value = recorded === null || status === "own" ? recorded : roundEstimate(recorded);
  const owed = recorded === null || equity === null ? null : recorded - equity;
  const paid = purchasePrice !== null && purchasePrice > 0 ? purchasePrice : null;
  return {
    value,
    owed,
    yours: value === null || owed === null ? null : value - owed,
    paid,
    change: value === null || paid === null ? null : { amount: value - paid, percent: ((value - paid) / paid) * PERCENT },
  };
}

/** Where the estimate sits between the low and high the source reported, 0 to 100. Null when the three do not make a range. */
export function positionInRange(low: number | null, value: number | null, high: number | null): number | null {
  if (low === null || value === null || high === null || ![low, value, high].every(Number.isFinite)) return null;
  if (low >= high || value < low || value > high) return null;
  return ((value - low) / (high - low)) * PERCENT;
}

/** No US mortgage is under half a percent a year; a smaller figure is a rate typed as a fraction (0.065 for 6.5). */
export const MORTGAGE_LIMITS = { maxBalance: 100_000_000, minRatePercent: 0.5, maxRatePercent: 25 } as const;

export interface MortgageDraft {
  balance: string;
  rate: string;
}
export type MortgageErrors = Partial<Record<keyof MortgageDraft, string>>;

/** Dollars, with commas only between thousands and at most cents, so "210.000" is asked about and not read as 210. */
const DOLLARS = /^(\d{1,3}(,\d{3})+|\d+)(\.\d{0,2})?$/;
const RATE = /^(\d+\.?\d*|\.\d+)$/;

const readNumber = (text: string, pattern: RegExp): number => {
  const cleaned = text.replace(/[$%\s]/g, "");
  return pattern.test(cleaned) ? Number(cleaned.replace(/,/g, "")) : Number.NaN;
};

/** What was typed as figures to save, or what is wrong with each field. */
export function readMortgageDraft(draft: MortgageDraft): { errors: MortgageErrors } | { balance: number; ratePercent: number } {
  const balance = readNumber(draft.balance, DOLLARS);
  const ratePercent = readNumber(draft.rate, RATE);
  const isBalanceValid = balance > 0 && balance <= MORTGAGE_LIMITS.maxBalance;
  const isRateValid = ratePercent >= MORTGAGE_LIMITS.minRatePercent && ratePercent <= MORTGAGE_LIMITS.maxRatePercent;
  if (isBalanceValid && isRateValid) return { balance, ratePercent };
  return {
    errors: {
      ...(!isBalanceValid && { balance: "Enter the balance in dollars, for example 210,000." }),
      ...(!isRateValid && { rate: `Enter a yearly rate from ${MORTGAGE_LIMITS.minRatePercent} to ${MORTGAGE_LIMITS.maxRatePercent}, for example 6.5.` }),
    },
  };
}
