/**
 * lib/fieldNotes.ts
 *
 * The one line under an input: what to enter, short enough to stay on one
 * line of the form. A help text that is short already is used as it is
 * (lib/assumptionHelp.ts); these stand in for the ones that would wrap.
 */

import { ASSUMPTION_HELP, REFINANCE_HELP, RENOVATION_HELP } from "./assumptionHelp";
import type { AssumptionKey } from "./assumptionStorage";

/** What fits on one line of the narrowest column on a wide screen. */
export const NOTE_MAX_LENGTH = 56;

export const FIELD_NOTES: Record<AssumptionKey, string> = {
  ...ASSUMPTION_HELP,
  monthlyRent: "The rent you pay now, or what this home would bring.",
  downPaymentPercent: "The share paid in cash, or that you no longer owe.",
  loanTermYears: "Years of payments left. New mortgages run 30 or 15.",
  annualPropertyTaxPercent: "A share of the home's value. It's on your tax bill.",
  annualInsurance: "A full year. Use your policy or a quote.",
  annualHoa: "A full year of fees. Enter 0 if there are none.",
  annualMaintenancePercent: "A share of the home's value. Many start with 1%.",
  managementPercent: "What a manager charges. 0 if you do it yourself.",
  annualCostInflationPercent: "For taxes, insurance and upkeep. 0 keeps them flat.",
  renovationBudget: "Counted as cash in, with no added resale value.",
  livingAreaSqft: "It's on the listing. It does not change these results.",
};

export const RENOVATION_NOTES: Record<keyof typeof RENOVATION_HELP, string> = {
  ...RENOVATION_HELP,
  valueAdded: "How much more the home would sell for afterward.",
  monthlyCarryingCost: "Mortgage, tax, insurance and upkeep during the work.",
  loanBalance: "Enter 0 if the mortgage is paid off.",
};

export const REFINANCE_NOTES: Record<keyof typeof REFINANCE_HELP, string> = {
  ...REFINANCE_HELP,
  balance: "It's on your latest mortgage statement.",
  closingCosts: "All lender and title charges for the new loan.",
  yearsPlanned: "How long you expect to keep the home and this loan.",
};
