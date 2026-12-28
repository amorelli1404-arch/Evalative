/**
 * lib/homeNumbers.ts
 *
 * The figures the agent knows, not the record, about a property that was
 * looked up by its address. The form starts from what was found and only what the reader
 * changes is saved, so an estimate they left alone still follows the next
 * update. The balance and the rate go to the account, which takes the two
 * together; everything else stays in this browser.
 */

import { readMortgageDraft } from "./homeStatement";
import { checkFiguresDraft, figureChanges, type CheckedFigures, type FiguresDraft, type SetupFigures } from "./onboarding";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";
import { roundEstimate } from "./workspaceAnalytics";

export interface KnownNumbers {
  /** Null while it is only the model's starting figure. */
  value: number | null;
  /** The value is the estimate, which is shown rounded everywhere. */
  isEstimate: boolean;
  rent: number | null;
  purchasePrice: number | undefined;
  /** As saved to the account. */
  owed: number | null;
  ratePercent: number | null;
  assumptions: Pick<PropertyAssumptions, "downPaymentPercent" | "loanTermYears">;
}

const PAID_OFF_PERCENT = 100;
const withCommas = (value: number | null | undefined): string => (value == null ? "" : value.toLocaleString("en-US", { maximumFractionDigits: 3 }));
const wholeDollars = (value: number | null): string => withCommas(value === null ? null : Math.round(value));
const isBlank = (text: string): boolean => text.trim() === "";
const LOAN_FIELDS = ["loanBalance", "rate", "yearsLeft"] as const;

export function numbersDraft({ value, isEstimate, rent, purchasePrice, owed, ratePercent, assumptions }: KnownNumbers): FiguresDraft {
  return {
    value: wholeDollars(value !== null && isEstimate ? roundEstimate(value) : value),
    purchasePrice: withCommas(purchasePrice),
    isPaidOff: owed === null && assumptions.downPaymentPercent === PAID_OFF_PERCENT,
    loanBalance: wholeDollars(owed),
    rate: withCommas(ratePercent),
    yearsLeft: owed !== null && assumptions.loanTermYears !== DEFAULT_ASSUMPTIONS.loanTermYears ? String(assumptions.loanTermYears) : "",
    rent: wholeDollars(rent),
  };
}

const NO_LOAN = { loanBalance: "", rate: "", yearsLeft: "" } as const;

export interface CheckedNumbers {
  errors: CheckedFigures["errors"];
  purchasePrice: number | undefined;
  /** Whether it was changed, so it is only written then. */
  isPurchasePriceChanged: boolean;
  /** For the analysis in this browser: only what the reader changed. */
  figures: Partial<SetupFigures>;
  /** For the account. Null when the mortgage there stays as it is. */
  account: { balance: number; ratePercent: number } | null;
}

/** The account's own rules: a balance and its rate go together, and a saved balance can be changed but not emptied. */
function checkAccountLoan(draft: FiguresDraft, wasSaved: boolean) {
  const hasLoan = !draft.isPaidOff && (wasSaved || LOAN_FIELDS.some((key) => !isBlank(draft[key])));
  if (!hasLoan) return { loan: null, errors: {} };
  const read = readMortgageDraft({ balance: draft.loanBalance, rate: draft.rate });
  if (!("errors" in read)) return { loan: read, errors: {} };
  const { balance, rate } = read.errors;
  return { loan: null, errors: { ...(balance && { loanBalance: balance }), ...(rate && { rate }) } };
}

/** What is wrong with the form, and what saving it writes where. */
export function checkNumbers(known: KnownNumbers, draft: FiguresDraft, currentYear: number): CheckedNumbers {
  const base = numbersDraft(known);
  const isTyped = (key: "value" | "rent") => !isBlank(draft[key]) && draft[key] !== base[key];
  const isLoanTouched = isTyped("value") || draft.isPaidOff !== base.isPaidOff || LOAN_FIELDS.some((key) => draft[key] !== base[key]);
  // An emptied value or rent goes back to what was found, and the loan is compared with the exact estimate, not the rounded one.
  const found = { value: known.value === null ? "" : String(known.value), rent: base.rent };
  const asRead = { ...draft, value: isTyped("value") ? draft.value : found.value, rent: isTyped("rent") ? draft.rent : found.rent };

  const account = checkAccountLoan(asRead, !isBlank(base.loanBalance));
  const withLoan = checkFiguresDraft(asRead, currentYear);
  const isLoanWrong = Object.keys(account.errors).length > 0 || LOAN_FIELDS.some((key) => withLoan.errors[key] !== undefined);
  // A saved loan this form cannot work with, such as one above the estimate, must not hold up the other answers.
  const isLoanLeftOut = isLoanWrong && !isLoanTouched;
  const read = isLoanLeftOut ? { ...asRead, ...NO_LOAN } : asRead;
  const checked = isLoanLeftOut ? checkFiguresDraft(read, currentYear) : withLoan;

  // The analysis keeps the loan as a share of the price in this browser. The account may know a balance it has not
  // seen, saved on another device, so a balance in the form always counts as new here.
  const before = { ...base, ...found, ...(!read.isPaidOff && NO_LOAN), isPaidOff: base.isPaidOff };
  const { homeValue, ...figures } = figureChanges(before, read, checked).figures;
  return {
    errors: { ...checked.errors, ...(!isLoanLeftOut && account.errors) },
    purchasePrice: checked.purchasePrice,
    isPurchasePriceChanged: draft.purchasePrice !== base.purchasePrice,
    // An estimate left alone is not the reader's own figure, so it keeps following updates.
    figures: { ...figures, ...(homeValue !== undefined && isTyped("value") && { homeValue }) },
    account: draft.loanBalance !== base.loanBalance || draft.rate !== base.rate ? account.loan : null,
  };
}
