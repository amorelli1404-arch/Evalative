/**
 * lib/decisions.ts
 *
 * The four big property decisions as one kind of answer:
 *
 *   rent_vs_buy        keep renting, or buy this home
 *   sell_vs_rent       sell now, or keep it and rent it out
 *   renovate_vs_sell   sell as it is, or renovate first and then sell
 *   refinance          keep the current mortgage, or replace it
 *
 * Each returns a DecisionReport: two options side by side (cash needed up
 * front, money paid out, monthly cash flow, where you stand at the end), a
 * recommendation with its reason, the break-even point, the position year
 * by year for a crossing chart, three scenarios, the assumptions used and
 * the risks that follow from the numbers.
 *
 * One set of formulas. Rent-vs-buy and sell-vs-rent are built from
 * lib/premiumTypes.ts's own breakdowns, so the figures here and every other
 * view that shows those verdicts cannot disagree. The loan arithmetic is
 * premiumTypes' payment and remaining-balance functions throughout.
 *
 * Nothing here is a forecast. The scenarios are fixed stress shifts applied
 * to the user's own inputs, labelled as such.
 */

import {
  NATIONAL_ROI_BY_PROJECT,
  OPTIMISTIC_APPRECIATION_DELTA_PP,
  OPTIMISTIC_COST_DELTA_PCT,
  OPTIMISTIC_RENT_DELTA_PCT,
  PESSIMISTIC_APPRECIATION_DELTA_PP,
  PESSIMISTIC_COST_DELTA_PCT,
  PESSIMISTIC_RENT_DELTA_PCT,
  REINVESTMENT_RETURN_PERCENT,
  calculateFinancing, calculateMonthlyMortgagePayment, calculateRemainingLoanBalance,
  rentVsBuyBreakdown, sellVsRentBreakdown,
  toCapitalInputs,
  toFinancingInputs,
  type ProjectType,
  type PropertyAssumptions,
} from "./premiumTypes";
import { buyingLeadSentence, findBuyingLead, type BuyingLead } from "./buyingLead";
import { hasYearlyRise, rentAndCostAssumption } from "./growthCopy";

export type DecisionId = "rent_vs_buy" | "sell_vs_rent" | "renovate_vs_sell" | "refinance";
export type DecisionCase = "conservative" | "expected" | "optimistic";

/** One side of a decision. Every amount is in dollars. */
export interface DecisionOption {
  key: string;
  label: string;
  /** Cash needed on day one. */
  initialCapital: number;
  /** Money paid out over the period, before anything comes back. */
  totalCost: number;
  /** Per month at the start. Negative means paying out. */
  monthlyCashFlow: number;
  /**
   * Where this option leaves you at the end of the period, on a scale shared
   * with the other option. Only the difference between the two means
   * anything; that difference is the advantage.
   */
  endPosition: number;
}

export interface DecisionScenario {
  case: DecisionCase;
  label: string;
  /** What was changed from the user's own figures, in words. */
  description: string;
  recommendedKey: string;
  /** How far ahead the recommended option is in this case. */
  advantage: number;
}

export interface DecisionBreakEven {
  label: string;
  /** Null when there is no break-even point within the range checked. */
  value: number | null;
  unit: "years" | "months" | "dollars" | "dollars_per_month";
  sentence: string;
}

export interface DecisionSeries {
  axisLabel: string;
  unit: "years" | "dollars";
  /** endPosition of option a and option b at each x. Where the lines cross is the break-even. */
  points: { x: number; a: number; b: number }[];
}

interface DecisionHeader {
  id: DecisionId;
  title: string;
  question: string;
}

export interface DecisionReady extends DecisionHeader {
  status: "ok";
  /** "over 7 years", "after 3 months of work". */
  horizon: string;
  options: [DecisionOption, DecisionOption];
  recommendedKey: string;
  recommendation: string;
  /** How far ahead the recommended option is. Never negative. */
  advantage: number;
  /** True when the two options are within CLOSE_CALL_SHARE of each other. */
  isCloseCall: boolean;
  explanation: string;
  breakEven: DecisionBreakEven;
  series: DecisionSeries;
  scenarios: DecisionScenario[];
  assumptions: string[];
  risks: string[];
}

/** A decision that cannot be worked out yet, and exactly what is missing. Never a guessed result. */
export interface DecisionUnavailable extends DecisionHeader {
  status: "insufficient_data";
  missing: string[];
}

export type DecisionReport = DecisionReady | DecisionUnavailable;

/** Two options closer than this share of the larger one are called a close call. */
export const CLOSE_CALL_SHARE = 0.02;
/** How far the break-even search and the yearly series look ahead. */
export const MAX_YEARS = 30;
const MIN_SERIES_YEARS = 10;

const usd = (value: number): string => `$${Math.round(Math.abs(value)).toLocaleString("en-US")}`;
const years = (n: number): string => `${n} ${n === 1 ? "year" : "years"}`;
const months = (n: number): string => `${n} ${n === 1 ? "month" : "months"}`;
const pct = (value: number): string => `${Math.round(value * 100) / 100}%`;

const CASE_LABEL: Record<DecisionCase, string> = { conservative: "Conservative", expected: "Expected", optimistic: "Optimistic" };

type Pair = [DecisionOption, DecisionOption];

function better(pair: Pair): { key: string; label: string; advantage: number; isCloseCall: boolean } {
  const [a, b] = pair;
  const winner = b.endPosition > a.endPosition ? b : a;
  const gap = Math.abs(b.endPosition - a.endPosition);
  const scale = Math.max(1, Math.abs(a.endPosition), Math.abs(b.endPosition));
  return { key: winner.key, label: winner.label, advantage: Math.round(gap), isCloseCall: gap / scale < CLOSE_CALL_SHARE };
}

function scenario(kind: DecisionCase, description: string, pair: Pair): DecisionScenario {
  const result = better(pair);
  return { case: kind, label: CASE_LABEL[kind], description, recommendedKey: result.key, advantage: result.advantage };
}

function seriesYears(holdingYears: number): number {
  return Math.min(MAX_YEARS, Math.max(MIN_SERIES_YEARS, Math.ceil(holdingYears)));
}

function unavailable(header: DecisionHeader, missing: string[]): DecisionUnavailable {
  return { ...header, status: "insufficient_data", missing };
}

function positive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function nonNegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

// ---------------------------------------------------------------------------
// Shared: the three market cases for the two decisions that depend on the market
// ---------------------------------------------------------------------------

/** The figures can be the reader's own or a sample home's, so no sentence here says whose they are. */
const UNCHANGED = "The same figures, unchanged.";

const MARKET_CASE_DESCRIPTION: Record<DecisionCase, string> = {
  conservative: `Prices grow ${Math.abs(PESSIMISTIC_APPRECIATION_DELTA_PP)} points slower, rent is ${Math.abs(PESSIMISTIC_RENT_DELTA_PCT)}% lower, upkeep and tax ${PESSIMISTIC_COST_DELTA_PCT}% higher.`,
  expected: UNCHANGED,
  optimistic: `Prices grow ${OPTIMISTIC_APPRECIATION_DELTA_PP} points faster, rent is ${OPTIMISTIC_RENT_DELTA_PCT}% higher, upkeep and tax ${Math.abs(OPTIMISTIC_COST_DELTA_PCT)}% lower.`,
};

/** The same stress shifts the return-cases view applies (premiumTypes' deltas), at the assumptions level. */
export function marketCase(a: PropertyAssumptions, kind: DecisionCase): PropertyAssumptions {
  if (kind === "expected") return a;
  const up = kind === "optimistic";
  const costFactor = 1 + (up ? OPTIMISTIC_COST_DELTA_PCT : PESSIMISTIC_COST_DELTA_PCT) / 100;
  return {
    ...a,
    annualAppreciationPercent: a.annualAppreciationPercent + (up ? OPTIMISTIC_APPRECIATION_DELTA_PP : PESSIMISTIC_APPRECIATION_DELTA_PP),
    monthlyRent: a.monthlyRent * (1 + (up ? OPTIMISTIC_RENT_DELTA_PCT : PESSIMISTIC_RENT_DELTA_PCT) / 100),
    annualMaintenancePercent: Math.max(0, a.annualMaintenancePercent * costFactor),
    annualPropertyTaxPercent: Math.max(0, a.annualPropertyTaxPercent * costFactor),
  };
}

function missingPropertyBasics(a: PropertyAssumptions, loanTerm: string): string[] {
  const missing: string[] = [];
  if (!positive(a.homeValue)) missing.push("The home's value");
  if (!positive(a.monthlyRent)) missing.push("The monthly rent");
  if (!positive(a.holdingYears)) missing.push("How many years you plan to hold");
  if (!positive(a.loanTermYears)) missing.push(loanTerm);
  return missing;
}

/** For how long the first month's figures hold: costs rise, and a loan ends. */
function monthsThatHolds(a: PropertyAssumptions, always: string): string {
  if (hasYearlyRise(a)) return " in the first year";
  return a.holdingYears > a.loanTermYears && a.downPaymentPercent < 100 ? " until the loan is paid off" : always;
}

function financingAssumptions(a: PropertyAssumptions, loan: string): string[] {
  return [
    `Home value ${usd(a.homeValue)}, growing ${pct(a.annualAppreciationPercent)} a year.`,
    loan,
    `Selling costs ${pct(a.sellingCostPercent)} of the sale price.`,
  ];
}

// ---------------------------------------------------------------------------
// A. Rent vs buy
// ---------------------------------------------------------------------------

const RENT_VS_BUY: DecisionHeader = { id: "rent_vs_buy", title: "Rent vs. buy", question: "Keep renting, or buy this home?" };

export function rentVsBuyPair(a: PropertyAssumptions): Pair {
  const inputs = toCapitalInputs(a);
  const parts = rentVsBuyBreakdown(inputs);
  const downPayment = a.homeValue * (a.downPaymentPercent / 100);
  return [
    { key: "rent", label: "Keep renting", initialCapital: 0, totalCost: parts.totalRentCost, monthlyCashFlow: -a.monthlyRent, endPosition: -parts.netRentCost },
    {
      key: "buy",
      label: "Buy",
      initialCapital: downPayment + parts.closingCosts,
      totalCost: parts.ownershipPayments + parts.closingCosts + parts.sellingCosts,
      monthlyCashFlow: -inputs.monthlyOwnCost,
      endPosition: -parts.totalBuyCost,
    },
  ];
}

const buyingLeadOf = (a: PropertyAssumptions): BuyingLead => findBuyingLead((year) => better(rentVsBuyPair({ ...a, holdingYears: year })).key === "buy", MAX_YEARS);

/** The first whole year in which buying is ahead of renting, or null if it never is within MAX_YEARS. */
export function rentVsBuyBreakEvenYear(a: PropertyAssumptions): number | null {
  return buyingLeadOf(a).from;
}

export function decideRentVsBuy(a: PropertyAssumptions): DecisionReport {
  const missing = missingPropertyBasics(a, "The loan term");
  if (missing.length > 0) return unavailable(RENT_VS_BUY, missing);

  const pair = rentVsBuyPair(a);
  const result = better(pair);
  const lead = buyingLeadOf(a);
  const breakEvenYear = lead.from;

  const risks: string[] = [];
  if (result.key === "buy" && breakEvenYear !== null && breakEvenYear > 1) {
    risks.push(`If you move before year ${breakEvenYear}, renting comes out ahead: the costs of buying and selling are not yet recovered.`);
  }
  const flat = better(rentVsBuyPair({ ...a, annualAppreciationPercent: 0 }));
  if (flat.key !== result.key) {
    risks.push(`This depends on prices rising. With no price growth, "${flat.label}" comes out ahead by ${usd(flat.advantage)}.`);
  }
  if (pair[1].monthlyCashFlow < pair[0].monthlyCashFlow) {
    risks.push(`Owning costs ${usd(pair[0].monthlyCashFlow - pair[1].monthlyCashFlow)} more a month than the rent${monthsThatHolds(a, ", every month")}, whatever the home is worth later.`);
  }
  if (a.closingCostPercent === 0) risks.push("No closing costs are counted. They are often 2% to 5% of the price, and they count against buying.");
  if (result.isCloseCall) risks.push("The two options are within 2% of each other. A small change in any figure can flip the answer.");

  return {
    ...RENT_VS_BUY,
    status: "ok",
    horizon: `over ${years(a.holdingYears)}`,
    options: pair,
    recommendedKey: result.key,
    recommendation: result.label,
    advantage: result.advantage,
    isCloseCall: result.isCloseCall,
    explanation:
      result.key === "buy"
        ? `At these figures, buying would leave you about ${usd(result.advantage)} better off than renting over ${years(a.holdingYears)}, after counting the loan you repay, the value the home gains, the cost of selling it and what your money could earn if you kept renting.`
        : `At these figures, renting would leave you about ${usd(result.advantage)} better off over ${years(a.holdingYears)}. Buying's payments, its selling costs and what your money could earn elsewhere would outweigh the loan repaid and the value gained in that time.`,
    breakEven: {
      label: "Buying pulls ahead",
      value: breakEvenYear,
      unit: "years",
      sentence: buyingLeadSentence(lead, MAX_YEARS),
    },
    series: {
      axisLabel: "Years held",
      unit: "years",
      points: Array.from({ length: seriesYears(a.holdingYears) }, (_, index) => {
        const [rent, buy] = rentVsBuyPair({ ...a, holdingYears: index + 1 });
        return { x: index + 1, a: Math.round(rent.endPosition), b: Math.round(buy.endPosition) };
      }),
    },
    scenarios: (["conservative", "expected", "optimistic"] as const).map((kind) =>
      scenario(kind, MARKET_CASE_DESCRIPTION[kind], rentVsBuyPair(marketCase(a, kind))),
    ),
    assumptions: [
      `Rent ${usd(a.monthlyRent)} a month. ${rentAndCostAssumption(a)}`,
      ...financingAssumptions(a, `Loan: ${pct(a.downPaymentPercent)} down, ${pct(a.interestRatePercent)} over ${years(a.loanTermYears)}.`),
      a.closingCostPercent > 0
        ? `Closing costs ${pct(a.closingCostPercent)} of the price (${usd(pair[1].initialCapital - a.homeValue * (a.downPaymentPercent / 100))}).`
        : "Closing costs are set to 0%. Enter your own to count them.",
      `If you keep renting, the down payment, the closing costs and each month's difference between owning and renting are invested at ${pct(REINVESTMENT_RETURN_PERCENT)} a year, before tax.`,
    ],
    risks,
  };
}

// ---------------------------------------------------------------------------
// B. Sell vs rent out
// ---------------------------------------------------------------------------

const SELL_VS_RENT: DecisionHeader = { id: "sell_vs_rent", title: "Sell vs. rent out", question: "Sell now, or keep it and rent it out?" };

export function sellVsRentPair(a: PropertyAssumptions): Pair {
  const inputs = toCapitalInputs(a);
  const parts = sellVsRentBreakdown(inputs);
  return [
    { key: "sell", label: "Sell now", initialCapital: 0, totalCost: parts.sellingCostsNow, monthlyCashFlow: 0, endPosition: parts.sellPathValue },
    {
      key: "rent_out",
      label: "Rent it out",
      initialCapital: 0,
      totalCost: parts.ownershipPayments + parts.futureSellingCosts,
      monthlyCashFlow: inputs.monthlyRentCollected - inputs.monthlyOwnCost,
      endPosition: parts.rentPathValue,
    },
  ];
}

/**
 * The monthly rent at which the two paths tie. The rental path's value is a
 * straight line in the rent, so two evaluations give it exactly. Null when
 * renting out wins even at no rent.
 */
export function sellVsRentBreakEvenRent(a: PropertyAssumptions): number | null {
  const gapAt = (rent: number) => {
    const [sell, rentOut] = sellVsRentPair({ ...a, monthlyRent: rent });
    return rentOut.endPosition - sell.endPosition;
  };
  const atZero = gapAt(0);
  const atThousand = gapAt(1000);
  const slope = (atThousand - atZero) / 1000;
  if (slope <= 0) return null;
  const rent = -atZero / slope;
  return rent > 0 ? Math.ceil(rent) : null;
}

export function decideSellVsRent(a: PropertyAssumptions): DecisionReport {
  const missing = missingPropertyBasics(a, "How many years are left on the mortgage");
  if (missing.length > 0) return unavailable(SELL_VS_RENT, missing);

  const pair = sellVsRentPair(a);
  const result = better(pair);
  const breakEvenRent = sellVsRentBreakEvenRent(a);
  const monthly = pair[1].monthlyCashFlow;

  const risks: string[] = [];
  if (monthly < 0) risks.push(`At this rent the home costs you ${usd(monthly)} a month out of pocket${monthsThatHolds(a, " while you hold it")}.`);
  if (a.vacancyPercent === 0 && a.managementPercent === 0) {
    risks.push("No empty months and no management fee are assumed. Enter both for a landlord's real income.");
  }
  const flat = better(sellVsRentPair({ ...a, annualAppreciationPercent: 0 }));
  if (flat.key !== result.key) {
    risks.push(`This depends on prices rising. With no price growth, "${flat.label}" comes out ahead by ${usd(flat.advantage)}.`);
  }
  if (pair[0].endPosition < 0) risks.push("Selling today would not clear the loan: you would still owe money after the sale.");
  if (result.isCloseCall) risks.push("The two options are within 2% of each other. A small change in any figure can flip the answer.");

  return {
    ...SELL_VS_RENT,
    status: "ok",
    horizon: `over ${years(a.holdingYears)}`,
    options: pair,
    recommendedKey: result.key,
    recommendation: result.label,
    advantage: result.advantage,
    isCloseCall: result.isCloseCall,
    explanation:
      result.key === "rent_out"
        ? `At these figures, keeping the home and renting it out would leave you about ${usd(result.advantage)} better off over ${years(a.holdingYears)} than selling today and investing the proceeds at ${pct(REINVESTMENT_RETURN_PERCENT)} a year.`
        : `At these figures, selling today and investing the proceeds at ${pct(REINVESTMENT_RETURN_PERCENT)} a year would leave you about ${usd(result.advantage)} better off over ${years(a.holdingYears)} than renting the home out.`,
    breakEven: {
      label: "Rent needed for renting out to win",
      value: breakEvenRent,
      unit: "dollars_per_month",
      sentence:
        breakEvenRent === null
          ? "Renting it out is ahead at any rent, at these figures."
          : `Renting it out wins once the rent is above ${usd(breakEvenRent)} a month. It is ${usd(a.monthlyRent)} now.`,
    },
    series: {
      axisLabel: "Years held",
      unit: "years",
      points: Array.from({ length: seriesYears(a.holdingYears) }, (_, index) => {
        const [sell, rentOut] = sellVsRentPair({ ...a, holdingYears: index + 1 });
        return { x: index + 1, a: Math.round(sell.endPosition), b: Math.round(rentOut.endPosition) };
      }),
    },
    scenarios: (["conservative", "expected", "optimistic"] as const).map((kind) =>
      scenario(kind, MARKET_CASE_DESCRIPTION[kind], sellVsRentPair(marketCase(a, kind))),
    ),
    assumptions: [
      `Rent ${usd(a.monthlyRent)} a month; ${pct(a.vacancyPercent)} lost to empty months and ${pct(a.managementPercent)} to management. ${rentAndCostAssumption(a)}`,
      ...financingAssumptions(a, `Mortgage: ${pct(a.downPaymentPercent)} of the home owned outright, the rest at ${pct(a.interestRatePercent)} with ${years(a.loanTermYears)} left.`),
      `Sale proceeds invested elsewhere earn ${pct(REINVESTMENT_RETURN_PERCENT)} a year.`,
      "The rental path also sells at the end and pays selling costs then. Tax on rent or on the sale is not counted.",
    ],
    risks,
  };
}

// ---------------------------------------------------------------------------
// C. Renovate vs sell as-is
// ---------------------------------------------------------------------------

export interface RenovateVsSellInputs {
  /** What the home would sell for today, as it is. */
  homeValue: number;
  /** What is still owed on it. 0 when owned outright. */
  loanBalance: number;
  sellingCostPercent: number;
  renovationCost: number;
  /** How much more the home would sell for after the work. */
  valueAdded: number;
  monthsOfWork: number;
  /** Mortgage, tax, insurance and upkeep paid each month while the work is done. */
  monthlyCarryingCost: number;
}

// Illustrative stress shifts on the user's own renovation figures -- not a
// forecast. Overruns and thinner resale gains are the two ways renovations
// most often disappoint, so the conservative case moves both.
export const RENOVATION_CONSERVATIVE = { valueAddedFactor: 0.75, costFactor: 1.15, durationFactor: 1.5 } as const;
export const RENOVATION_OPTIMISTIC = { valueAddedFactor: 1.15, costFactor: 1.0, durationFactor: 1.0 } as const;

const RENOVATE_VS_SELL: DecisionHeader = { id: "renovate_vs_sell", title: "Renovate vs. sell as-is", question: "Sell it as it is, or renovate first and then sell?" };

export function renovateVsSellPair(inputs: RenovateVsSellInputs): Pair {
  const share = inputs.sellingCostPercent / 100;
  const asIsSellingCosts = inputs.homeValue * share;
  const afterValue = inputs.homeValue + inputs.valueAdded;
  const afterSellingCosts = afterValue * share;
  const carrying = inputs.monthlyCarryingCost * inputs.monthsOfWork;
  return [
    {
      key: "sell_as_is",
      label: "Sell as-is",
      initialCapital: 0,
      totalCost: asIsSellingCosts,
      monthlyCashFlow: 0,
      endPosition: inputs.homeValue - asIsSellingCosts - inputs.loanBalance,
    },
    {
      key: "renovate",
      label: "Renovate, then sell",
      initialCapital: inputs.renovationCost,
      totalCost: inputs.renovationCost + carrying + afterSellingCosts,
      monthlyCashFlow: -inputs.monthlyCarryingCost,
      endPosition: afterValue - afterSellingCosts - inputs.loanBalance - inputs.renovationCost - carrying,
    },
  ];
}

/** What renovating first costs besides the work itself: owning the home meanwhile, and the selling costs on the extra price. */
export function renovationSideCosts(inputs: RenovateVsSellInputs): number {
  return inputs.monthlyCarryingCost * inputs.monthsOfWork + inputs.valueAdded * (inputs.sellingCostPercent / 100);
}

/** The extra sale price the work must produce to pay for itself, the months of carrying costs and the selling costs on that extra price. */
export function renovationBreakEvenValueAdded(inputs: RenovateVsSellInputs): number | null {
  const keepShare = 1 - inputs.sellingCostPercent / 100;
  if (keepShare <= 0) return null;
  return Math.ceil((inputs.renovationCost + inputs.monthlyCarryingCost * inputs.monthsOfWork) / keepShare);
}

function renovationCase(inputs: RenovateVsSellInputs, shift: { valueAddedFactor: number; costFactor: number; durationFactor: number }): RenovateVsSellInputs {
  return {
    ...inputs,
    valueAdded: inputs.valueAdded * shift.valueAddedFactor,
    renovationCost: inputs.renovationCost * shift.costFactor,
    monthsOfWork: inputs.monthsOfWork * shift.durationFactor,
  };
}

/** Starting figures for a project type from the published national survey (premiumTypes' sourced table). The user is expected to replace them. */
export function renovationDefaults(type: ProjectType): { renovationCost: number; valueAdded: number; source: string } {
  const benchmark = NATIONAL_ROI_BY_PROJECT[type];
  return {
    renovationCost: benchmark.baselineCost,
    valueAdded: Math.round(benchmark.baselineCost * benchmark.recoupRate),
    source: benchmark.source.name,
  };
}

export function decideRenovateVsSell(inputs: RenovateVsSellInputs): DecisionReport {
  const missing: string[] = [];
  if (!positive(inputs.homeValue)) missing.push("The home's value as it is");
  if (!positive(inputs.renovationCost)) missing.push("The renovation cost");
  if (!nonNegative(inputs.valueAdded)) missing.push("The value the work would add");
  if (!nonNegative(inputs.monthsOfWork)) missing.push("How long the work takes");
  if (!nonNegative(inputs.loanBalance) || !nonNegative(inputs.monthlyCarryingCost) || !nonNegative(inputs.sellingCostPercent)) {
    missing.push("Valid loan, carrying-cost and selling-cost figures");
  }
  if (missing.length > 0) return unavailable(RENOVATE_VS_SELL, missing);

  const pair = renovateVsSellPair(inputs);
  const result = better(pair);
  const needed = renovationBreakEvenValueAdded(inputs);
  const conservative = renovateVsSellPair(renovationCase(inputs, RENOVATION_CONSERVATIVE));
  const optimistic = renovateVsSellPair(renovationCase(inputs, RENOVATION_OPTIMISTIC));
  const returnPercent = Math.round(((pair[1].endPosition - pair[0].endPosition) / inputs.renovationCost) * 1000) / 10;

  const risks: string[] = ["The value added is an estimate. A photo or a national survey cannot show hidden problems or what local buyers will pay."];
  const conservativeResult = better(conservative);
  if (result.key === "renovate" && conservativeResult.key !== "renovate") {
    risks.push(`If the work runs 15% over budget, takes half as long again and adds 25% less value, selling as-is would have been ${usd(conservativeResult.advantage)} better.`);
  }
  if (inputs.monthsOfWork > 0 && inputs.monthlyCarryingCost > 0) {
    risks.push(`Every extra month of work costs another ${usd(inputs.monthlyCarryingCost)} in mortgage, tax, insurance and upkeep.`);
  }
  if (result.isCloseCall) risks.push("The two options are within 2% of each other. A small change in any figure can flip the answer.");

  const maxX = Math.max(inputs.valueAdded, needed ?? 0, inputs.renovationCost) * 1.5;
  const steps = 12;

  return {
    ...RENOVATE_VS_SELL,
    status: "ok",
    horizon: inputs.monthsOfWork > 0 ? `after ${months(Math.round(inputs.monthsOfWork))} of work` : "with the work done straight away",
    options: pair,
    recommendedKey: result.key,
    recommendation: result.label,
    advantage: result.advantage,
    isCloseCall: result.isCloseCall,
    explanation:
      result.key === "renovate"
        ? `At these figures, renovating first would leave you about ${usd(result.advantage)} more from the sale than selling as-is, a ${returnPercent}% return on the ${usd(inputs.renovationCost)} spent, after carrying and selling costs.`
        : `At these figures, selling as-is would leave you about ${usd(result.advantage)} more. The work would add ${usd(inputs.valueAdded)} to the price but cost ${usd(inputs.renovationCost)} plus ${usd(inputs.monthlyCarryingCost * inputs.monthsOfWork)} of carrying costs and the selling costs on the higher price.`,
    breakEven: {
      label: "Value the work must add",
      value: needed,
      unit: "dollars",
      sentence:
        needed === null
          ? "Selling costs take the whole sale price at these figures, so no amount of added value pays for the work."
          : `The work must add at least ${usd(needed)} to the sale price to pay for itself. At these figures it adds ${usd(inputs.valueAdded)}.`,
    },
    series: {
      axisLabel: "Value added by the work",
      unit: "dollars",
      points: Array.from({ length: steps + 1 }, (_, index) => {
        const x = Math.round((maxX * index) / steps);
        const [asIs, renovate] = renovateVsSellPair({ ...inputs, valueAdded: x });
        return { x, a: Math.round(asIs.endPosition), b: Math.round(renovate.endPosition) };
      }),
    },
    scenarios: [
      scenario("conservative", "The work costs 15% more, takes half as long again and adds 25% less value.", conservative),
      scenario("expected", UNCHANGED, pair),
      scenario("optimistic", "The work comes in on budget and on time and adds 15% more value.", optimistic),
    ],
    assumptions: [
      `As-is value ${usd(inputs.homeValue)}; ${usd(inputs.loanBalance)} still owed on the loan.`,
      `Renovation ${usd(inputs.renovationCost)}, paid in cash, adding ${usd(inputs.valueAdded)} to the sale price.`,
      `${months(Math.round(inputs.monthsOfWork))} of work at ${usd(inputs.monthlyCarryingCost)} a month in carrying costs.`,
      `Selling costs ${pct(inputs.sellingCostPercent)} of the sale price, either way.`,
      "Prices are assumed not to move during the work, and the loan balance is treated as unchanged over those months.",
    ],
    risks,
  };
}

// ---------------------------------------------------------------------------
// D. Refinance vs existing mortgage
// ---------------------------------------------------------------------------

export interface RefinanceInputs {
  /** What is owed on the current mortgage today. */
  balance: number;
  currentRatePercent: number;
  /** Years left on the current mortgage. */
  remainingYears: number;
  newRatePercent: number;
  newTermYears: number;
  /** Fees to refinance, in dollars. */
  closingCosts: number;
  /** True adds the fees to the new loan instead of paying them in cash. */
  rollCostsIntoLoan: boolean;
  /** How long you expect to keep the home and the loan. */
  yearsPlanned: number;
}

const REFINANCE: DecisionHeader = { id: "refinance", title: "Refinance vs. current mortgage", question: "Keep your mortgage, or replace it with a new one?" };

interface LoanPath {
  payment: number;
  paidOver: (yearsHeld: number) => number;
  balanceAt: (yearsHeld: number) => number;
  totalInterest: number;
}

function loanPath(principal: number, ratePercent: number, termYears: number): LoanPath {
  const payment = calculateMonthlyMortgagePayment(principal, ratePercent, termYears);
  return {
    payment,
    paidOver: (yearsHeld) => payment * 12 * Math.min(Math.max(0, yearsHeld), termYears),
    balanceAt: (yearsHeld) => calculateRemainingLoanBalance(principal, ratePercent, termYears, yearsHeld),
    totalInterest: payment * 12 * termYears - principal,
  };
}

function refinancePaths(inputs: RefinanceInputs): { current: LoanPath; next: LoanPath; upfront: number } {
  const rolled = inputs.rollCostsIntoLoan ? inputs.closingCosts : 0;
  return {
    current: loanPath(inputs.balance, inputs.currentRatePercent, inputs.remainingYears),
    next: loanPath(inputs.balance + rolled, inputs.newRatePercent, inputs.newTermYears),
    upfront: inputs.closingCosts - rolled,
  };
}

/**
 * Position at the end of the period = minus everything paid, minus what is
 * still owed. Two loans on the same home are comparable on exactly that.
 */
export function refinancePair(inputs: RefinanceInputs, yearsHeld: number = inputs.yearsPlanned): Pair {
  const { current, next, upfront } = refinancePaths(inputs);
  return [
    {
      key: "keep",
      label: "Keep current mortgage",
      initialCapital: 0,
      totalCost: current.paidOver(yearsHeld),
      monthlyCashFlow: -current.payment,
      endPosition: -current.paidOver(yearsHeld) - current.balanceAt(yearsHeld),
    },
    {
      key: "refinance",
      label: "Refinance",
      initialCapital: upfront,
      totalCost: upfront + next.paidOver(yearsHeld),
      monthlyCashFlow: -next.payment,
      endPosition: -upfront - next.paidOver(yearsHeld) - next.balanceAt(yearsHeld),
    },
  ];
}

/** Months of lower payments needed to cover the fees. Null when the new payment is not lower. */
export function refinanceBreakEvenMonths(inputs: RefinanceInputs): number | null {
  const { current, next } = refinancePaths(inputs);
  const saving = current.payment - next.payment;
  if (saving <= 0) return null;
  return Math.ceil(inputs.closingCosts / saving);
}

export function decideRefinance(inputs: RefinanceInputs): DecisionReport {
  const missing: string[] = [];
  if (!positive(inputs.balance)) missing.push("What you still owe on the mortgage");
  if (!nonNegative(inputs.currentRatePercent)) missing.push("Your current interest rate");
  if (!positive(inputs.remainingYears)) missing.push("How many years are left on the mortgage");
  if (!nonNegative(inputs.newRatePercent)) missing.push("The new interest rate");
  if (!positive(inputs.newTermYears)) missing.push("The new loan's term");
  if (!nonNegative(inputs.closingCosts)) missing.push("The refinancing fees");
  if (!positive(inputs.yearsPlanned)) missing.push("How long you plan to keep the home");
  if (missing.length > 0) return unavailable(REFINANCE, missing);

  const pair = refinancePair(inputs);
  const result = better(pair);
  const { current, next } = refinancePaths(inputs);
  const monthlySaving = current.payment - next.payment;
  const breakEven = refinanceBreakEvenMonths(inputs);
  const extraInterest = next.totalInterest - current.totalInterest;

  const risks: string[] = [];
  if (breakEven !== null && breakEven > 0) {
    risks.push(`If you sell or refinance again before month ${breakEven}, the fees are not recovered.`);
  }
  if (extraInterest > 0 && monthlySaving > 0) {
    risks.push(`The payment is lower, but kept to the end the new loan costs ${usd(extraInterest)} more interest in total, because it runs ${years(inputs.newTermYears)} instead of the ${years(inputs.remainingYears)} you have left.`);
  }
  if (monthlySaving < 0) risks.push(`The new payment is ${usd(monthlySaving)} a month higher than what you pay now.`);
  if (inputs.rollCostsIntoLoan && inputs.closingCosts > 0) risks.push(`Adding the ${usd(inputs.closingCosts)} of fees to the loan means paying interest on them too.`);
  if (result.isCloseCall) risks.push("The two options are within 2% of each other. A small change in rate or fees can flip the answer.");

  const shorter = Math.max(1, Math.round(inputs.yearsPlanned / 2));
  const longer = Math.min(MAX_YEARS, Math.round(inputs.yearsPlanned * 1.5));
  const horizonYears = seriesYears(inputs.yearsPlanned);

  return {
    ...REFINANCE,
    status: "ok",
    horizon: `over ${years(inputs.yearsPlanned)}`,
    options: pair,
    recommendedKey: result.key,
    recommendation: result.label,
    advantage: result.advantage,
    isCloseCall: result.isCloseCall,
    explanation:
      result.key === "refinance"
        ? `At these figures, refinancing would leave you about ${usd(result.advantage)} better off over ${years(inputs.yearsPlanned)}, counting the fees, every payment and what you would still owe at the end.${monthlySaving > 0 ? ` The payment would fall by ${usd(monthlySaving)} a month.` : ""}`
        : `At these figures, keeping your mortgage would leave you about ${usd(result.advantage)} better off over ${years(inputs.yearsPlanned)}, counting the fees, every payment and what you would still owe at the end.`,
    breakEven: {
      label: "Fees recovered",
      value: breakEven,
      unit: "months",
      sentence:
        breakEven === null
          ? "The new payment is not lower than the current one, so the fees are never recovered through the payment."
          : breakEven === 0
            ? "There are no fees to recover."
            : `The lower payment covers the fees after ${months(breakEven)}.`,
    },
    series: {
      axisLabel: "Years kept",
      unit: "years",
      points: Array.from({ length: horizonYears }, (_, index) => {
        const [keep, refinance] = refinancePair(inputs, index + 1);
        return { x: index + 1, a: Math.round(keep.endPosition), b: Math.round(refinance.endPosition) };
      }),
    },
    scenarios: [
      scenario("conservative", `You sell or move after ${years(shorter)} instead.`, refinancePair(inputs, shorter)),
      scenario("expected", `You keep the home and the loan for ${years(inputs.yearsPlanned)}.`, pair),
      scenario("optimistic", `You keep them for ${years(longer)}.`, refinancePair(inputs, longer)),
    ],
    assumptions: [
      `Current mortgage: ${usd(inputs.balance)} owed at ${pct(inputs.currentRatePercent)} with ${years(inputs.remainingYears)} left (${usd(current.payment)} a month).`,
      `New mortgage: ${pct(inputs.newRatePercent)} over ${years(inputs.newTermYears)} (${usd(next.payment)} a month).`,
      inputs.rollCostsIntoLoan ? `Fees of ${usd(inputs.closingCosts)} are added to the new loan.` : `Fees of ${usd(inputs.closingCosts)} are paid in cash.`,
      "Both rates are fixed for the whole term. Payments cover principal and interest only; tax and insurance are the same either way.",
    ],
    risks,
  };
}

// ---------------------------------------------------------------------------
// Starting inputs for C and D from the shared assumptions
// ---------------------------------------------------------------------------

/** The share of a refinanced balance used as the starting fee estimate; the backend's ESTIMATED_REFI_CLOSING_COST_PCT. Editable. */
export const DEFAULT_REFINANCE_FEE_PERCENT = 2;

/**
 * Starting figures for the refinance decision. The current mortgage is the
 * one in the shared assumptions; the new rate starts at `marketRatePercent`
 * when a live rate is known and otherwise at the current rate, which shows
 * "no saving" until the user enters a real quote -- never an invented rate.
 */
export function refinanceInputsFrom(a: PropertyAssumptions, marketRatePercent?: number | null): RefinanceInputs {
  const financing = calculateFinancing(toFinancingInputs(a));
  return {
    balance: Math.round(financing.loanAmount),
    currentRatePercent: a.interestRatePercent,
    remainingYears: a.loanTermYears,
    newRatePercent: typeof marketRatePercent === "number" && marketRatePercent > 0 ? marketRatePercent : a.interestRatePercent,
    newTermYears: 30,
    closingCosts: Math.round(financing.loanAmount * (DEFAULT_REFINANCE_FEE_PERCENT / 100)),
    rollCostsIntoLoan: false,
    yearsPlanned: a.holdingYears,
  };
}

/**
 * The starting figures with what the reader typed on top. Until they type a
 * lender's rate or fees, those two follow the loan they did type: the new rate
 * stays at the current one and the fees at the same share of the balance, so
 * no saving shows that nobody has offered.
 */
export function refinanceInputsWith(start: RefinanceInputs, edits: Partial<RefinanceInputs>): RefinanceInputs {
  return {
    ...start,
    ...(edits.currentRatePercent !== undefined ? { newRatePercent: edits.currentRatePercent } : {}),
    ...(edits.balance !== undefined ? { closingCosts: Math.round(edits.balance * (DEFAULT_REFINANCE_FEE_PERCENT / 100)) } : {}),
    ...edits,
  };
}

/** Starting figures for renovate-vs-sell: the shared home value and loan, and a project's published national cost and resale share. */
export function renovateVsSellInputsFrom(a: PropertyAssumptions, type: ProjectType, monthsOfWork = 3): RenovateVsSellInputs {
  const financing = calculateFinancing(toFinancingInputs(a));
  const project = renovationDefaults(type);
  return {
    homeValue: a.homeValue,
    loanBalance: Math.round(financing.loanAmount),
    sellingCostPercent: a.sellingCostPercent,
    renovationCost: project.renovationCost,
    valueAdded: project.valueAdded,
    monthsOfWork,
    monthlyCarryingCost: Math.round(financing.totalMonthlyCost),
  };
}

/** All four, in the order the workspace shows them. */
export function decideAll(a: PropertyAssumptions, renovation: RenovateVsSellInputs, refinance: RefinanceInputs): DecisionReport[] {
  return [decideRentVsBuy(a), decideSellVsRent(a), decideRenovateVsSell(renovation), decideRefinance(refinance)];
}
