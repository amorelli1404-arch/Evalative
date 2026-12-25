/**
 * lib/holdingYears.ts
 *
 * What a monthly amount adds up to over the years a home is kept: paid as it
 * is, or invested as it comes in. An amount can rise once a year; a mortgage
 * payment does not, and stops when the loan is paid off. Used by
 * lib/premiumTypes.ts for every figure that covers more than one year.
 */

const MONTHS = 12;

/** Rent and running costs rise every year by these; both 0 keeps them as they are today. */
export interface YearlyGrowth {
  rentPercent: number;
  costPercent: number;
}

/** A home's monthly money in the first year. `rent` is what comes in, or what a tenant pays. */
export interface MonthlyMoney {
  rent: number;
  /** Tax, insurance, HOA and upkeep. */
  runningCosts: number;
  mortgagePayment: number;
  loanTermYears: number;
}

/**
 * How many year-one amounts a figure growing at `ratePercent` a year adds up
 * to over the hold: 1 + (1+r) + (1+r)^2 + ..., with a final part-year counted
 * for the share of it that is held. At 0% this is simply the years held.
 */
export function compoundedYears(ratePercent: number, holdingYears: number): number {
  const years = Math.max(0, holdingYears);
  const wholeYears = Math.floor(years);
  const growth = 1 + ratePercent / 100;
  const whole = Array.from({ length: wholeYears }, (_, year) => Math.pow(growth, year)).reduce((sum, factor) => sum + factor, 0);
  return whole + (years - wholeYears) * Math.pow(growth, wholeYears);
}

/** The years in which the loan is still being paid. */
const mortgageYears = (loanTermYears: number, holdingYears: number): number => Math.min(Math.max(0, holdingYears), loanTermYears);

/** Everything paid for owning the home over the hold: running costs and the mortgage. */
export function ownershipPaid({ runningCosts, mortgagePayment, loanTermYears }: Omit<MonthlyMoney, "rent">, { costPercent }: Pick<YearlyGrowth, "costPercent">, holdingYears: number): number {
  return runningCosts * MONTHS * compoundedYears(costPercent, holdingYears) + mortgagePayment * MONTHS * mortgageYears(loanTermYears, holdingYears);
}

/**
 * What the owner adds of their own money in the years the rent does not cover
 * the costs. A year with money left over does not make up for another.
 */
export function addedAlongTheWay({ rent, runningCosts, mortgagePayment, loanTermYears }: MonthlyMoney, { rentPercent, costPercent }: YearlyGrowth, holdingYears: number): number {
  return Array.from({ length: Math.ceil(Math.max(0, holdingYears)) }, (_, year) => {
    const share = Math.min(1, holdingYears - year);
    const rentIn = rent * MONTHS * share * Math.pow(1 + rentPercent / 100, year);
    const costs = runningCosts * MONTHS * share * Math.pow(1 + costPercent / 100, year);
    const mortgage = mortgagePayment * MONTHS * Math.min(share, Math.max(0, loanTermYears - year));
    return Math.max(0, costs + mortgage - rentIn);
  }).reduce((sum, shortfall) => sum + shortfall, 0);
}

/** What one dollar put in at the end of every month for `years` has grown to by then. */
function monthlySavings(returnPercent: number, years: number): number {
  const monthlyRate = Math.pow(1 + returnPercent / 100, 1 / MONTHS) - 1;
  return monthlyRate === 0 ? years * MONTHS : (Math.pow(1 + monthlyRate, years * MONTHS) - 1) / monthlyRate;
}

/** The same for an amount that rises by `ratePercent` once a year. */
function risingSavings(returnPercent: number, ratePercent: number, holdingYears: number): number {
  return Array.from({ length: Math.ceil(Math.max(0, holdingYears)) }, (_, year) => {
    const share = Math.min(1, holdingYears - year);
    const left = holdingYears - year - share;
    return Math.pow(1 + ratePercent / 100, year) * monthlySavings(returnPercent, share) * Math.pow(1 + returnPercent / 100, left);
  }).reduce((sum, value) => sum + value, 0);
}

/**
 * What somebody who goes on renting earns by investing the money they keep:
 * the cash a buyer pays up front, and every month what owning costs more than
 * the rent. Only the earnings, not the money itself. In months where owning
 * is the cheaper of the two the buyer has the money to invest, and it counts
 * against renting.
 */
export function earningsOnMoneyKept(upFrontCash: number, monthly: MonthlyMoney, growth: YearlyGrowth, holdingYears: number, returnPercent: number): number {
  const paidYears = mortgageYears(monthly.loanTermYears, holdingYears);
  const costsInvested =
    monthly.runningCosts * risingSavings(returnPercent, growth.costPercent, holdingYears) +
    monthly.mortgagePayment * monthlySavings(returnPercent, paidYears) * Math.pow(1 + returnPercent / 100, Math.max(0, holdingYears) - paidYears);
  const rentInvested = monthly.rent * risingSavings(returnPercent, growth.rentPercent, holdingYears);
  const moneyKept = ownershipPaid(monthly, growth, holdingYears) - monthly.rent * MONTHS * compoundedYears(growth.rentPercent, holdingYears);
  return upFrontCash * (Math.pow(1 + returnPercent / 100, Math.max(0, holdingYears)) - 1) + costsInvested - rentInvested - moneyKept;
}
