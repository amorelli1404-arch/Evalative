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
  monthlyRent: "The market rent, or the rent your client pays now.",
  downPaymentPercent: "The share paid in cash, or no longer owed.",
  loanTermYears: "Years of payments left. New mortgages run 30 or 15.",
  annualPropertyTaxPercent: "A share of the property's value. It's on the tax bill.",
  annualInsurance: "A full year, from the policy or a quote.",
  annualHoa: "A full year of fees. Enter 0 if there are none.",
  annualMaintenancePercent: "A share of the property's value. Many start with 1%.",
  managementPercent: "What a manager charges. 0 if the owner does it.",
  annualCostInflationPercent: "For taxes, insurance and upkeep. 0 keeps them flat.",
  renovationBudget: "Counted as cash in, with no added resale value.",
  livingAreaSqft: "It's on the listing. It does not change these results.",
  sellingCostPercent: "Commission and closing costs, as a share of the price.",
  closingCostPercent: "Lender, title and tax fees, as a share of the price.",
};

export const RENOVATION_NOTES: Record<keyof typeof RENOVATION_HELP, string> = {
  ...RENOVATION_HELP,
  monthsOfWork: "From the first day of work until it can be listed.",
  valueAdded: "How much more the property would sell for afterward.",
  monthlyCarryingCost: "Mortgage, tax, insurance and upkeep during the work.",
  loanBalance: "Enter 0 if the mortgage is paid off.",
};

export const REFINANCE_NOTES: Record<keyof typeof REFINANCE_HELP, string> = {
  ...REFINANCE_HELP,
  balance: "It's on the latest mortgage statement.",
  closingCosts: "All lender and title charges for the new loan.",
  yearsPlanned: "How long your client expects to keep it and this loan.",
};
