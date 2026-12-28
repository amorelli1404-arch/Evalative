/**
 * lib/homeStatement.ts
 *
 * Reads the mortgage as it is typed in: the balance in dollars and the yearly
 * rate. What cannot be read is asked about, never guessed.
 */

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
