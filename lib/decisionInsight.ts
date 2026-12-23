/**
 * lib/decisionInsight.ts
 *
 * The three things a reader needs right after an answer (lib/decisions.ts):
 * why it came out that way, which of their figures it depends on most, and
 * what to do about it.
 *
 * Nothing is guessed. Each figure is moved by a fixed, everyday amount (rent
 * by a tenth, a rate by a point) while the others stay put, and the one that
 * moves the gap between the two options furthest is named. The same formulas
 * then say where the answer would change to the other option.
 */

import {
  MAX_YEARS,
  RENOVATION_CONSERVATIVE,
  RENOVATION_OPTIMISTIC,
  refinancePair,
  renovateVsSellPair,
  rentVsBuyPair,
  sellVsRentPair,
  type DecisionOption,
  type RefinanceInputs,
  type RenovateVsSellInputs,
} from "./decisions";
import { REINVESTMENT_RETURN_PERCENT, type PropertyAssumptions } from "./premiumTypes";

type Unit = "percentPerYear" | "percent" | "dollars" | "dollarsPerMonth" | "years" | "months";

/** One figure of a decision, and how it is moved to see what depends on it. */
interface Lever<Inputs> {
  /** As it starts a sentence: "Home price growth". */
  name: string;
  read: (inputs: Inputs) => number;
  write: (inputs: Inputs, value: number) => Inputs;
  unit: Unit;
  /** The figure a little lower and a little higher, by an amount that would surprise nobody. */
  nudge: (value: number) => readonly [number, number];
  /** How far the search for the point where the answer changes goes. */
  range: (value: number) => readonly [number, number];
  /** How to find out the real figure. */
  check: string;
}

export interface DecisionInsight {
  /** Why the better option comes out ahead: what each of the two would leave or cost. */
  reason: string;
  /** The figure the answer depends on most, as it starts a sentence. */
  assumption: string;
  /** That figure as entered: "4.2% a year". */
  entered: string;
  /** Where the answer would change, or how far the figure can move without changing it. */
  dependence: string;
  nextStep: string;
}

const scaled = (low: number, high: number) => (value: number) => [value * low, value * high] as const;
const shifted = (by: number, floor = 0) => (value: number) => [Math.max(floor, value - by), value + by] as const;
const between = (low: number, high: number) => (value: number) => [Math.min(low, value), Math.max(high, value)] as const;

const CHECK = {
  growth: "Ask a local agent what homes like this one sold for five years ago and what they sell for today. Then enter that yearly growth here.",
  rent: "Look up what three similar homes nearby rent for, and enter that figure here.",
  value: "Compare recent sales of similar homes nearby, or ask an agent for a price opinion, and enter that value here.",
  stay: "Settle how long you would realistically keep the home, and enter that number of years here.",
  loan: "Ask two lenders for a written quote, and enter the rate you are offered here.",
  upkeep: "Add up what you spent on repairs over the last few years, or ask a home inspector, and enter the yearly share here.",
} as const;

const RENT_VS_BUY: readonly Lever<PropertyAssumptions>[] = [
  { name: "Home price growth", unit: "percentPerYear", read: (a) => a.annualAppreciationPercent, write: (a, v) => ({ ...a, annualAppreciationPercent: v }), nudge: shifted(1.5, -20), range: between(-5, 10), check: CHECK.growth },
  { name: "The monthly rent", unit: "dollarsPerMonth", read: (a) => a.monthlyRent, write: (a, v) => ({ ...a, monthlyRent: v }), nudge: scaled(0.9, 1.1), range: scaled(0.4, 2), check: CHECK.rent },
  { name: "Your loan's interest rate", unit: "percent", read: (a) => a.interestRatePercent, write: (a, v) => ({ ...a, interestRatePercent: v }), nudge: shifted(1), range: between(2, 12), check: CHECK.loan },
  { name: "How long you keep the home", unit: "years", read: (a) => a.holdingYears, write: (a, v) => ({ ...a, holdingYears: v }), nudge: shifted(2, 1), range: between(1, MAX_YEARS), check: CHECK.stay },
  { name: "The home's price", unit: "dollars", read: (a) => a.homeValue, write: (a, v) => ({ ...a, homeValue: v }), nudge: scaled(0.95, 1.05), range: scaled(0.6, 1.6), check: CHECK.value },
  { name: "Yearly upkeep", unit: "percentPerYear", read: (a) => a.annualMaintenancePercent, write: (a, v) => ({ ...a, annualMaintenancePercent: v }), nudge: shifted(0.5), range: between(0, 5), check: CHECK.upkeep },
];

const SELL_VS_RENT: readonly Lever<PropertyAssumptions>[] = [
  ...RENT_VS_BUY.filter((lever) => lever.name !== "The home's price"),
  { name: "The home's value today", unit: "dollars", read: (a) => a.homeValue, write: (a, v) => ({ ...a, homeValue: v }), nudge: scaled(0.95, 1.05), range: scaled(0.6, 1.6), check: CHECK.value },
  { name: "Empty months", unit: "percent", read: (a) => a.vacancyPercent, write: (a, v) => ({ ...a, vacancyPercent: v }), nudge: shifted(5), range: between(0, 50), check: "Ask a local property manager how long homes like this stay empty between tenants, and enter that share of the year here." },
];

const RENOVATE_VS_SELL: readonly Lever<RenovateVsSellInputs>[] = [
  { name: "The value the work adds", unit: "dollars", read: (i) => i.valueAdded, write: (i, v) => ({ ...i, valueAdded: v }), nudge: scaled(RENOVATION_CONSERVATIVE.valueAddedFactor, RENOVATION_OPTIMISTIC.valueAddedFactor), range: (v) => [0, Math.max(v, 1000) * 5], check: "Ask a local agent what the home would sell for with the work done, and enter the difference here." },
  { name: "The cost of the work", unit: "dollars", read: (i) => i.renovationCost, write: (i, v) => ({ ...i, renovationCost: v }), nudge: scaled(0.9, RENOVATION_CONSERVATIVE.costFactor), range: (v) => [v * 0.1, v * 3], check: "Get written quotes from two contractors, and enter the one you would accept here." },
  { name: "How long the work takes", unit: "months", read: (i) => i.monthsOfWork, write: (i, v) => ({ ...i, monthsOfWork: v }), nudge: scaled(0.75, RENOVATION_CONSERVATIVE.durationFactor), range: (v) => [0, Math.max(v, 24)], check: "Ask the contractor for a written start and finish date, and enter the number of months here." },
];

const REFINANCE: readonly Lever<RefinanceInputs>[] = [
  { name: "The new loan's rate", unit: "percent", read: (i) => i.newRatePercent, write: (i, v) => ({ ...i, newRatePercent: v }), nudge: shifted(0.5), range: between(1, 12), check: "Ask two lenders for a Loan Estimate, the standard form that lists the rate and the fees, and enter both here." },
  { name: "How long you keep the loan", unit: "years", read: (i) => i.yearsPlanned, write: (i, v) => ({ ...i, yearsPlanned: v }), nudge: shifted(2, 1), range: between(1, MAX_YEARS), check: CHECK.stay },
  { name: "The refinancing fees", unit: "dollars", read: (i) => i.closingCosts, write: (i, v) => ({ ...i, closingCosts: v }), nudge: scaled(0.75, 1.25), range: (v) => [0, Math.max(v, 1000) * 4], check: "Ask two lenders for a Loan Estimate, the standard form that lists every fee, and enter the total here." },
];

/** What each option is called in the middle of a sentence. */
const IN_A_SENTENCE: Record<string, string> = {
  rent: "renting",
  buy: "buying",
  sell: "selling now",
  rent_out: "renting it out",
  sell_as_is: "selling as-is",
  renovate: "renovating first",
  keep: "keeping your mortgage",
  refinance: "refinancing",
};

/** How finely each unit is worth saying. A turning point is an estimate, not a threshold to the dollar. */
const PRECISION: Record<Unit, number> = { percentPerYear: 0.1, percent: 0.1, dollars: 1000, dollarsPerMonth: 10, years: 1, months: 1 };
const FINE_DOLLARS = 100;
const FINE_DOLLARS_BELOW = 20_000;

function rounded(value: number, unit: Unit): number {
  const step = unit === "dollars" && Math.abs(value) < FINE_DOLLARS_BELOW ? FINE_DOLLARS : PRECISION[unit];
  // Dividing by a whole number keeps 4.2 from becoming 4.200000000000001.
  return step < 1 ? Math.round(value * (1 / step)) / Math.round(1 / step) : Math.round(value / step) * step;
}

const plain = (value: number): string => `${Math.round(value * 1000) / 1000}`;
const dollars = (value: number): string => `$${Math.round(value).toLocaleString("en-US")}`;
const counted = (value: number, noun: string): string => `${plain(value)} ${noun}${value === 1 ? "" : "s"}`;

function say(value: number, unit: Unit): string {
  switch (unit) {
    case "percentPerYear": return `${plain(value)}% a year`;
    case "percent": return `${plain(value)}%`;
    case "dollars": return dollars(value);
    case "dollarsPerMonth": return `${dollars(value)} a month`;
    case "years": return counted(value, "year");
    case "months": return counted(value, "month");
  }
}

type PairOf<Inputs> = (inputs: Inputs) => readonly [DecisionOption, DecisionOption];

/** How far the second option is ahead of the first. */
const gapOf = <Inputs>(pair: PairOf<Inputs>, inputs: Inputs): number => {
  const [a, b] = pair(inputs);
  return b.endPosition - a.endPosition;
};

const SEARCH_STEPS = 60;
const HALVINGS = 40;

/** Walking from the entered figure towards `end`, the first figure at which the other option is ahead. Null when there is none. */
function turningPoint(isSame: (value: number) => boolean, start: number, end: number, isWhole: boolean): number | null {
  const steps = isWhole ? Math.floor(Math.abs(end - start)) : SEARCH_STEPS;
  const stride = isWhole ? Math.sign(end - start) : (end - start) / SEARCH_STEPS;
  let near = start;
  for (let step = 1; step <= steps; step += 1) {
    const far = start + stride * step;
    if (!isSame(far)) {
      if (isWhole) return far;
      let beyond = far;
      for (let i = 0; i < HALVINGS; i += 1) {
        const middle = (near + beyond) / 2;
        if (isSame(middle)) near = middle;
        else beyond = middle;
      }
      return beyond;
    }
    near = far;
  }
  return null;
}

const isWholeUnit = (unit: Unit): boolean => unit === "years" || unit === "months";

function dependenceOf<Inputs>(pair: PairOf<Inputs>, lever: Lever<Inputs>, inputs: Inputs): string {
  const entered = lever.read(inputs);
  const [a, b] = pair(inputs);
  const isSecondAhead = b.endPosition > a.endPosition;
  const other = IN_A_SENTENCE[(isSecondAhead ? a : b).key];
  const isSame = (value: number) => gapOf(pair, lever.write(inputs, value)) > 0 === isSecondAhead;
  const [low, high] = lever.range(entered);
  const isWhole = isWholeUnit(lever.unit);
  const turns = [low, high]
    .map((end) => ({ end, at: end === entered ? null : turningPoint(isSame, entered, end, isWhole) }))
    .filter((turn): turn is { end: number; at: number } => turn.at !== null)
    .sort((x, y) => Math.abs(x.at - entered) - Math.abs(y.at - entered));
  if (turns.length === 0) {
    return `The answer stays the same anywhere from ${say(rounded(low, lever.unit), lever.unit)} to ${say(rounded(high, lever.unit), lever.unit)}.`;
  }
  const { at } = turns[0];
  const isLower = at < entered;
  const spoken = say(rounded(at, lever.unit), lever.unit);
  if (rounded(at, lever.unit) === rounded(entered, lever.unit)) return `That is almost exactly where the answer changes to ${other}.`;
  // A whole number of years is itself the nearest one with the other answer.
  if (isWhole) return `At ${spoken} instead, ${other} would come out ahead.`;
  return `${isLower ? "Below" : "Above"} about ${spoken}, ${other} would come out ahead.`;
}

type ReasonOf<Inputs> = (inputs: Inputs, options: readonly [DecisionOption, DecisionOption]) => string;

/** "leave you $90,000", or "leave you $4,000 short" for a home worth less than its loan. */
const leaves = (amount: number): string => `leave you ${dollars(Math.abs(amount))}${amount < 0 ? " short" : ""}`;

const rentVsBuyReason: ReasonOf<PropertyAssumptions> = (a, [rent, buy]) =>
  `Rent would come to ${dollars(-rent.endPosition)} over ${counted(a.holdingYears, "year")}. Buying would ${buy.endPosition > 0 ? leaves(buy.endPosition) : `cost ${dollars(-buy.endPosition)}`}, once the value gained, the loan repaid and the cost of selling are counted.`;

const sellVsRentReason: ReasonOf<PropertyAssumptions> = (a, [sell, rentOut]) =>
  `Sold now${sell.endPosition > 0 ? `, with the money invested at ${plain(REINVESTMENT_RETURN_PERCENT)}% a year` : ""}, the home would ${leaves(sell.endPosition)} after ${counted(a.holdingYears, "year")}. Rented out until then and sold, it would ${leaves(rentOut.endPosition)}.`;

const renovateVsSellReason: ReasonOf<RenovateVsSellInputs> = (i, [asIs, renovated]) =>
  `Sold as it is, the home would ${leaves(asIs.endPosition)}. With the work done first it would ${leaves(renovated.endPosition)}, after ${dollars(i.renovationCost)} for the work and ${dollars(i.monthlyCarryingCost * i.monthsOfWork)} to run the home meanwhile.`;

const refinanceReason: ReasonOf<RefinanceInputs> = (i, [keep, next]) =>
  `What you pay over ${counted(i.yearsPlanned, "year")} plus what you would still owe comes to ${dollars(-next.endPosition)} with a new loan, fees included, and ${dollars(-keep.endPosition)} with your current one.`;

function insightFrom<Inputs>(pair: PairOf<Inputs>, levers: readonly Lever<Inputs>[], reasonOf: ReasonOf<Inputs>, inputs: Inputs): DecisionInsight {
  const now = gapOf(pair, inputs);
  const swing = (lever: Lever<Inputs>) => Math.max(...lever.nudge(lever.read(inputs)).map((value) => Math.abs(gapOf(pair, lever.write(inputs, value)) - now)));
  const strongest = levers.map((lever) => ({ lever, swing: swing(lever) })).reduce((best, next) => (next.swing > best.swing ? next : best)).lever;
  return {
    reason: reasonOf(inputs, pair(inputs)),
    assumption: strongest.name,
    entered: say(strongest.read(inputs), strongest.unit),
    dependence: dependenceOf(pair, strongest, inputs),
    nextStep: strongest.check,
  };
}

/** For a decision that has an answer; the inputs are the ones the answer was worked out from. */
export const rentVsBuyInsight = (a: PropertyAssumptions): DecisionInsight => insightFrom(rentVsBuyPair, RENT_VS_BUY, rentVsBuyReason, a);
export const sellVsRentInsight = (a: PropertyAssumptions): DecisionInsight => insightFrom(sellVsRentPair, SELL_VS_RENT, sellVsRentReason, a);
export const renovateVsSellInsight = (inputs: RenovateVsSellInputs): DecisionInsight => insightFrom(renovateVsSellPair, RENOVATE_VS_SELL, renovateVsSellReason, inputs);
export const refinanceInsight = (inputs: RefinanceInputs): DecisionInsight => insightFrom((i: RefinanceInputs) => refinancePair(i), REFINANCE, refinanceReason, inputs);
