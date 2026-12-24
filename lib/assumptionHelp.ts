/**
 * lib/assumptionHelp.ts
 *
 * One plain sentence or two under each figure of the model: what it is, in
 * the words of somebody who has never filled in a spreadsheet for a home,
 * and what to enter. Pinned by a test to cover every figure and to stay short.
 */

import type { AssumptionKey } from "./assumptionStorage";

export const HELP_MAX_LENGTH = 130;

export const ASSUMPTION_HELP: Record<AssumptionKey, string> = {
  homeValue: "The asking price, or what the home would sell for today.",
  livingAreaSqft: "The heated floor space. It's on the listing or the tax record.",
  monthlyRent: "What you pay in rent now, or what this home would rent for.",
  interestRatePercent: "The rate on your mortgage, or on a lender's quote.",
  loanTermYears: "How many years of payments are left. For a new mortgage, its full length: most run 30 or 15.",
  downPaymentPercent: "The share paid in cash. If you own the home already, the share you no longer owe.",
  annualHoa: "Homeowners association fees for a full year. Enter 0 if there are none.",
  annualInsurance: "Homeowners insurance for a full year. Use your policy or a quote.",
  annualMaintenancePercent: "Repairs and upkeep in a year, as a share of the home's value. Many owners start with 1%.",
  annualPropertyTaxPercent: "A year of property tax, as a share of the home's value. It's on the county tax bill.",
  annualAppreciationPercent: "How much the home gains in value each year, also called home price growth. Nobody can know it, so try a lower figure too.",
  holdingYears: "How many years you expect to keep the home.",
  sellingCostPercent: "Agent commission and closing costs when you sell, as a share of the sale price.",
  renovationBudget: "What you plan to spend on work right after buying.",
  vacancyPercent: "The share of the year without a paying tenant. 5% is about 18 days.",
  managementPercent: "What a property manager charges, as a share of the rent. Enter 0 if you do it yourself.",
  closingCostPercent: "Lender, title and tax fees when you buy, as a share of the price.",
  annualRentGrowthPercent: "How much the rent goes up each year. 0 keeps it flat.",
  annualCostInflationPercent: "How much taxes, insurance and upkeep go up each year. 0 keeps them flat.",
};

/** The same for the two decisions with figures of their own. */
export const RENOVATION_HELP = {
  project: "Pick the closest one. It fills in a national average cost.",
  renovationCost: "The full price of the work, from a contractor's quote.",
  valueAdded: "How much more the home would sell for with the work done.",
  monthsOfWork: "From the first day of work until the home can be listed.",
  monthlyCarryingCost: "What the home costs you each month while the work goes on: mortgage, tax, insurance and upkeep.",
  loanBalance: "What you still owe on the mortgage. Enter 0 if it is paid off.",
} as const;

export const REFINANCE_HELP = {
  balance: "What you still owe. It's on your latest mortgage statement.",
  currentRatePercent: "The rate you pay now. It's on the same statement.",
  remainingYears: "How many years of payments are left.",
  newRatePercent: "The rate a lender has offered you.",
  newTermYears: "How many years the new mortgage would run.",
  closingCosts: "Everything the lender and title company charge to set up the new loan.",
  yearsPlanned: "How many years you expect to keep the home and the new loan.",
  rollCostsIntoLoan: "You pay the fees over time, with interest, instead of in cash.",
} as const;
