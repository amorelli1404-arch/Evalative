/**
 * lib/assumptionHelp.ts
 *
 * One plain sentence or two under each figure of the model: what it is, and
 * what an agent enters for a client's property. Pinned by a test to cover every figure and to stay short.
 */

import type { AssumptionKey } from "./assumptionStorage";

export const HELP_MAX_LENGTH = 130;

export const ASSUMPTION_HELP: Record<AssumptionKey, string> = {
  homeValue: "List price, or what the property would sell for today.",
  livingAreaSqft: "The heated floor space. It's on the listing or the tax record.",
  monthlyRent: "What the property would rent for, or what your buyer pays in rent now.",
  interestRatePercent: "The rate on your client's mortgage or a lender's quote.",
  loanTermYears: "How many years of payments are left. For a new mortgage, its full length: most run 30 or 15.",
  downPaymentPercent: "The share paid in cash. For a client who owns the property already, the share no longer owed.",
  annualHoa: "Homeowners association fees for a full year. Enter 0 if there are none.",
  annualInsurance: "Homeowners insurance for a full year, from the policy or a quote.",
  annualMaintenancePercent: "Repairs and upkeep in a year, as a share of the property's value. 1% is a common start.",
  annualPropertyTaxPercent: "A year of property tax, as a share of the property's value. It's on the county tax bill.",
  annualAppreciationPercent: "How much the property gains in value each year. Nobody can know it in advance, so try a lower figure too.",
  holdingYears: "How many years your client expects to keep the property.",
  sellingCostPercent: "Agent commission and closing costs at sale, as a share of the sale price.",
  renovationBudget: "What your client plans to spend on work right after buying.",
  vacancyPercent: "The share of the year without a paying tenant. 5% is about 18 days.",
  managementPercent: "What a property manager charges, as a share of the rent. Enter 0 if the owner manages it.",
  closingCostPercent: "Lender, title and tax fees at purchase, as a share of the price.",
  annualRentGrowthPercent: "How much the rent goes up each year. 0 keeps it flat.",
  annualCostInflationPercent: "How much taxes, insurance and upkeep go up each year. 0 keeps them flat.",
};

/** The same for the two decisions with figures of their own. */
export const RENOVATION_HELP = {
  project: "Pick the closest one. It fills in a national average cost.",
  renovationCost: "The full price of the work, from a contractor's quote.",
  valueAdded: "How much more the property would sell for with the work done.",
  monthsOfWork: "From the first day of work until the property can be listed.",
  monthlyCarryingCost: "What the property costs each month while the work goes on: mortgage, tax, insurance and upkeep.",
  loanBalance: "What your client still owes on the mortgage. Enter 0 if it is paid off.",
} as const;

export const REFINANCE_HELP = {
  balance: "What your client still owes. It's on the latest mortgage statement.",
  currentRatePercent: "The rate paid now. It's on the same statement.",
  remainingYears: "How many years of payments are left.",
  newRatePercent: "The rate a lender has offered.",
  newTermYears: "How many years the new mortgage would run.",
  closingCosts: "Everything the lender and title company charge to set up the new loan.",
  yearsPlanned: "How many years your client expects to keep the property and the new loan.",
  rollCostsIntoLoan: "The fees are paid over time, with interest, instead of in cash.",
} as const;
