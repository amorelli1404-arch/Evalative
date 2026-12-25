/**
 * lib/decisionInsight.ts
 *
 * The three things a reader needs right after an answer (lib/decisions.ts):
 * why it came out that way, which of their figures it depends on most, and
 * what to do about it.
 *
 * Nothing is guessed. Each figure is moved by a fixed, everyday amount (rent
 * by a tenth, a rate by a point) while the others stay put. Of the figures
 * that can turn the answer around, the one that moves the gap between the two
 * options furthest is named, with the point where the other option takes over
 * by the same formulas. Only when none of them can is the furthest-moving one
 * named with how far it may go.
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
  /** What to do with it then. */
  enter?: string;
}

/** The figure an answer depends on most, and what to do about it. */
export interface Influence {
  /** The figure, as it starts a sentence. */
  assumption: string;
  /** That figure as entered: "4.2% a year". */
  entered: string;
  /** Where the answer would change, or how far the figure can move without changing it. */
  dependence: string;
  /** Whether that figure alone can turn the answer around. */
  canFlip: boolean;
  /** `dependence` as a sentence of its own, for a card with no room for the figure's name. Null when nothing turns the answer around. */
  condition: string | null;
  /** How to find out the real figure, for a page where nothing can be entered. */
  check: string;
  /** The same, with what to do with it then. */
  nextStep: string;
}

export interface DecisionInsight extends Influence {
  /** Why the better option comes out ahead: what each of the two would leave or cost. */
  reason: string;
}

/** The parts of an answer, called the same wherever one is shown. */
export const ANSWER_LABELS = {
  option: "Estimated better option",
  reason: "Main reason",
  influence: "What it depends on most",
  next: "What to do next",
} as const;

/** "Home price growth, set at 4.2% a year." */
export const influenceLine = ({ assumption, entered }: Pick<Influence, "assumption" | "entered">): string => `${assumption}, set at ${entered}.`;

const scaled = (low: number, high: number) => (value: number) => [value * low, value * high] as const;
const shifted = (by: number, floor = 0) => (value: number) => [Math.max(floor, value - by), value + by] as const;
const between = (low: number, high: number) => (value: number) => [Math.min(low, value), Math.max(high, value)] as const;

const ENTER = "Then enter that figure here.";
const CHECK = {
  growth: { check: "Ask a local agent how much home prices nearby rise in an average year.", enter: "Then enter it here, and try a lower figure too." },
  rentPaid: { check: "Look at your lease or your last payment for the rent you pay now." },
  rentAsked: { check: "Ask a local property manager what the home would really rent for." },
  price: { check: "Look up what similar homes nearby sold for lately, so you know what this one is worth.", enter: "Then enter the price you would pay here." },
  value: { check: "Ask a local agent what the home would sell for today." },
  stay: { check: "Settle how long you would realistically keep the home.", enter: "Then enter that number of years here." },
  loan: { check: "Ask two lenders for a written quote.", enter: "Then enter the rate you are offered here." },
  statement: { check: "Look up the interest rate on your latest mortgage statement." },
  upkeep: { check: "Ask a home inspector what share of the home's value to set aside for repairs each year.", enter: "Then enter that share here." },
  vacancy: { check: "Ask a local property manager what share of the year homes like this stand empty.", enter: "Then enter that share here." },
  valueAdded: { check: "Ask a local agent what the home would sell for with the work done, and without it.", enter: "Then enter the difference here." },
  workCost: { check: "Get written quotes from two contractors.", enter: "Then enter the one you would accept here." },
  workTime: { check: "Ask the contractor for a written start and finish date.", enter: "Then enter the number of months here." },
  loanEstimate: { check: "Ask two lenders for a Loan Estimate, the standard form that lists the rate and every fee.", enter: "Then enter the better offer here." },
} as const;

type Market = Lever<PropertyAssumptions>;
const GROWTH: Market = { name: "Home price growth", unit: "percentPerYear", read: (a) => a.annualAppreciationPercent, write: (a, v) => ({ ...a, annualAppreciationPercent: v }), nudge: shifted(1.5, -20), range: between(-5, 10), ...CHECK.growth };
const RENT: Omit<Market, "check"> = { name: "The monthly rent", unit: "dollarsPerMonth", read: (a) => a.monthlyRent, write: (a, v) => ({ ...a, monthlyRent: v }), nudge: scaled(0.9, 1.1), range: scaled(0.4, 2) };
const RATE: Omit<Market, "check"> = { name: "Your loan's interest rate", unit: "percent", read: (a) => a.interestRatePercent, write: (a, v) => ({ ...a, interestRatePercent: v }), nudge: shifted(1), range: between(2, 12) };
const STAY: Market = { name: "How long you keep the home", unit: "years", read: (a) => a.holdingYears, write: (a, v) => ({ ...a, holdingYears: v }), nudge: shifted(2, 1), range: between(1, MAX_YEARS), ...CHECK.stay };
const PRICE: Omit<Market, "check" | "name"> = { unit: "dollars", read: (a) => a.homeValue, write: (a, v) => ({ ...a, homeValue: v }), nudge: scaled(0.95, 1.05), range: scaled(0.6, 1.6) };
const UPKEEP: Market = { name: "Yearly upkeep", unit: "percentPerYear", read: (a) => a.annualMaintenancePercent, write: (a, v) => ({ ...a, annualMaintenancePercent: v }), nudge: shifted(0.5), range: between(0, 5), ...CHECK.upkeep };
const VACANCY: Market = { name: "Empty months", unit: "percent", read: (a) => a.vacancyPercent, write: (a, v) => ({ ...a, vacancyPercent: v }), nudge: shifted(5), range: between(0, 50), ...CHECK.vacancy };

/** A buyer knows the rent they pay and can still shop for the loan. An owner knows the loan, and has to find out the rent. */
const RENT_VS_BUY: readonly Market[] = [GROWTH, { ...RENT, ...CHECK.rentPaid }, { ...RATE, ...CHECK.loan }, STAY, { ...PRICE, name: "The home's price", ...CHECK.price }, UPKEEP];
const SELL_VS_RENT: readonly Market[] = [GROWTH, { ...RENT, ...CHECK.rentAsked }, { ...RATE, ...CHECK.statement }, STAY, UPKEEP, { ...PRICE, name: "The home's value today", ...CHECK.value }, VACANCY];

type Work = Pick<RenovateVsSellInputs, "renovationCost" | "valueAdded">;
const workLevers = <Inputs extends Work>(): readonly Lever<Inputs>[] => [
  { name: "The value the work adds", unit: "dollars", read: (i) => i.valueAdded, write: (i, v) => ({ ...i, valueAdded: v }), nudge: scaled(RENOVATION_CONSERVATIVE.valueAddedFactor, RENOVATION_OPTIMISTIC.valueAddedFactor), range: (v) => [0, Math.max(v, 1000) * 5], ...CHECK.valueAdded },
  { name: "The cost of the work", unit: "dollars", read: (i) => i.renovationCost, write: (i, v) => ({ ...i, renovationCost: v }), nudge: scaled(0.9, RENOVATION_CONSERVATIVE.costFactor), range: (v) => [v * 0.1, v * 3], ...CHECK.workCost },
];
const RENOVATE_VS_SELL: readonly Lever<RenovateVsSellInputs>[] = [
  ...workLevers<RenovateVsSellInputs>(),
  { name: "How long the work takes", unit: "months", read: (i) => i.monthsOfWork, write: (i, v) => ({ ...i, monthsOfWork: v }), nudge: scaled(0.75, RENOVATION_CONSERVATIVE.durationFactor), range: (v) => [0, Math.max(v, 24)], ...CHECK.workTime },
];

const REFINANCE: readonly Lever<RefinanceInputs>[] = [
  { name: "The new loan's rate", unit: "percent", read: (i) => i.newRatePercent, write: (i, v) => ({ ...i, newRatePercent: v }), nudge: shifted(0.5), range: between(1, 12), ...CHECK.loanEstimate },
  { name: "How long you keep the loan", unit: "years", read: (i) => i.yearsPlanned, write: (i, v) => ({ ...i, yearsPlanned: v }), nudge: shifted(2, 1), range: between(1, MAX_YEARS), ...CHECK.stay },
  { name: "The refinancing fees", unit: "dollars", read: (i) => i.closingCosts, write: (i, v) => ({ ...i, closingCosts: v }), nudge: scaled(0.75, 1.25), range: (v) => [0, Math.max(v, 1000) * 4], ...CHECK.loanEstimate },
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
  wait: "waiting",
  renovate_now: "renovating now",
};

/** How finely each unit is worth saying. A turning point is an estimate, not a threshold to the dollar. */
const PRECISION: Record<Unit, number> = { percentPerYear: 0.1, percent: 0.1, dollars: 1000, dollarsPerMonth: 10, years: 1, months: 1 };
const FINE_DOLLARS = 100;
/** The cost and the gain of a renovation are said to the hundred, the price of a home to the thousand. */
const FINE_DOLLARS_BELOW = 100_000;
/** Keeps 5% from reading as 4.9% when the arithmetic leaves 4.9999999. */
const HAIR = 1e-6;

const stepOf = (value: number, unit: Unit): number => (unit === "dollars" && Math.abs(value) < FINE_DOLLARS_BELOW ? FINE_DOLLARS : PRECISION[unit]);

function onStep(value: number, step: number, round: (steps: number) => number = Math.round): number {
  // Dividing by a whole number keeps 4.2 from becoming 4.200000000000001, and adding 0 keeps a rounded -0 from being said.
  return (step < 1 ? round(value * (1 / step)) / Math.round(1 / step) : round(value / step) * step) + 0;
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

type Side = Pick<DecisionOption, "key" | "endPosition">;
type PairOf<Inputs> = (inputs: Inputs) => readonly [Side, Side];

/** How far the second option is ahead of the first. */
const gapOf = <Inputs>(pair: PairOf<Inputs>, inputs: Inputs): number => {
  const [a, b] = pair(inputs);
  return b.endPosition - a.endPosition;
};

const isWholeUnit = (unit: Unit): boolean => unit === "years" || unit === "months";

const SEARCH_STEPS = 60;
const HALVINGS = 40;

/** Walking from the entered figure towards `end`, the first figure at which the other option is ahead. Null when there is none. */
function turningPoint(isSame: (value: number) => boolean, start: number, end: number): number | null {
  const stride = (end - start) / SEARCH_STEPS;
  let near = start;
  for (let step = 1; step <= SEARCH_STEPS; step += 1) {
    const far = start + stride * step;
    if (!isSame(far)) {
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

/** The same in whole years or months, also when half a one was entered: the figure tried is then the figure said. */
function wholeTurningPoint(isSame: (value: number) => boolean, start: number, end: number): number | null {
  const isDown = end < start;
  for (let value = isDown ? Math.ceil(start) - 1 : Math.floor(start) + 1; isDown ? value >= end : value <= end; value += isDown ? -1 : 1) {
    if (!isSame(value)) return value;
  }
  return null;
}

/** One figure, how far it moves the gap, and the nearest point at which it turns the answer around. */
interface Weighed<Inputs> {
  lever: Lever<Inputs>;
  swing: number;
  turn: number | null;
}

/** Whether the option ahead now is still ahead with the figure at `value`. */
const sameAnswer = <Inputs>(pair: PairOf<Inputs>, lever: Lever<Inputs>, inputs: Inputs) => {
  const isSecondAhead = gapOf(pair, inputs) > 0;
  return (value: number): boolean => gapOf(pair, lever.write(inputs, value)) > 0 === isSecondAhead;
};

function weigh<Inputs>(pair: PairOf<Inputs>, lever: Lever<Inputs>, inputs: Inputs): Weighed<Inputs> {
  const entered = lever.read(inputs);
  const now = gapOf(pair, inputs);
  const isSame = sameAnswer(pair, lever, inputs);
  const search = isWholeUnit(lever.unit) ? wholeTurningPoint : turningPoint;
  const turns = lever
    .range(entered)
    .map((end) => search(isSame, entered, end))
    .filter((at): at is number => at !== null)
    .sort((x, y) => Math.abs(x - entered) - Math.abs(y - entered));
  return {
    lever,
    swing: Math.max(...lever.nudge(entered).map((value) => Math.abs(gapOf(pair, lever.write(inputs, value)) - now))),
    turn: turns[0] ?? null,
  };
}

const DEAD_HEAT_DOLLARS = 1;

/** The turning point as it is said: the nearest round figure that has the other answer, or a dead heat, when it is entered. */
function roundTurn<Inputs>(pair: PairOf<Inputs>, { lever }: Weighed<Inputs>, inputs: Inputs, at: number): number {
  const step = stepOf(at, lever.unit);
  const nearest = onStep(at, step);
  const there = lever.write(inputs, nearest);
  const isTurned = !sameAnswer(pair, lever, inputs)(nearest) || Math.abs(gapOf(pair, there)) < DEAD_HEAT_DOLLARS;
  return isTurned ? nearest : onStep(nearest + Math.sign(at - lever.read(inputs)) * step, step);
}

function dependenceOf<Inputs>(pair: PairOf<Inputs>, weighed: Weighed<Inputs>, inputs: Inputs): string {
  const { lever, turn } = weighed;
  const { unit } = lever;
  const entered = lever.read(inputs);
  if (turn === null) {
    const [low, high] = lever.range(entered);
    const from = onStep(low, stepOf(low, unit), (steps) => Math.ceil(steps - HAIR));
    const to = onStep(high, stepOf(high, unit), (steps) => Math.floor(steps + HAIR));
    return `The answer stays the same anywhere from ${say(from, unit)} to ${say(to, unit)}.`;
  }
  const [a, b] = pair(inputs);
  const other = IN_A_SENTENCE[(b.endPosition > a.endPosition ? a : b).key];
  // A whole number of years is itself the nearest one with the other answer.
  if (isWholeUnit(unit)) return `At ${say(turn, unit)} instead, ${other} would come out ahead.`;
  if (Math.abs(turn - entered) < stepOf(turn, unit)) return `That is almost exactly where the answer changes to ${other}.`;
  return `${turn < entered ? "Below" : "Above"} about ${say(roundTurn(pair, weighed, inputs, turn), unit)}, ${other} would come out ahead.`;
}

const startLower = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** "Renting wins if prices grow less than about 3.1% a year", from the same turning point as the sentence above. */
function conditionOf<Inputs>(pair: PairOf<Inputs>, weighed: Weighed<Inputs>, inputs: Inputs): string | null {
  const { lever, turn } = weighed;
  if (turn === null) return null;
  const isAtTheEdge = Math.abs(turn - lever.read(inputs)) < stepOf(turn, lever.unit);
  if (lever.name !== GROWTH.name || isAtTheEdge) return `${lever.name}: ${startLower(dependenceOf(pair, weighed, inputs))}`;
  const [a, b] = pair(inputs);
  const other = IN_A_SENTENCE[(b.endPosition > a.endPosition ? a : b).key];
  return `${other.charAt(0).toUpperCase()}${other.slice(1)} wins if prices grow ${turn < lever.read(inputs) ? "less" : "more"} than about ${say(roundTurn(pair, weighed, inputs, turn), lever.unit)}.`;
}

/** Of the figures that can turn the answer around, the one that moves it furthest. Of all of them only when none can. */
function influenceFrom<Inputs>(pair: PairOf<Inputs>, levers: readonly Lever<Inputs>[], inputs: Inputs): Influence {
  const all = levers.map((lever) => weigh(pair, lever, inputs));
  const turning = all.filter(({ turn }) => turn !== null);
  const strongest = (turning.length > 0 ? turning : all).reduce((best, next) => (next.swing > best.swing ? next : best));
  const { name, read, unit, check, enter = ENTER } = strongest.lever;
  return {
    assumption: name,
    entered: say(read(inputs), unit),
    dependence: dependenceOf(pair, strongest, inputs),
    canFlip: strongest.turn !== null,
    condition: conditionOf(pair, strongest, inputs),
    check,
    nextStep: `${check} ${enter}`,
  };
}

type ReasonOf<Inputs> = (inputs: Inputs, options: readonly [Side, Side]) => string;

/** "leave you $90,000", or "leave you $4,000 short" for a home worth less than its loan. */
const leaves = (amount: number): string => `leave you ${dollars(Math.abs(amount))}${amount < 0 ? " short" : ""}`;

/** What a choice brings in beyond its costs. The down payment is kept either way, so this is never the money in hand at the end. */
const wouldCost = (net: number): string => (net > 0 ? `bring in ${dollars(net)} more than it costs` : `cost ${dollars(-net)}`);

const rentVsBuyReason: ReasonOf<PropertyAssumptions> = (a, [rent, buy]) =>
  `Renting would ${wouldCost(rent.endPosition)} over ${counted(a.holdingYears, "year")}, with the money you keep invested at ${plain(REINVESTMENT_RETURN_PERCENT)}% a year. Buying would ${wouldCost(buy.endPosition)}, once the change in the home's value, the loan repaid and the cost of selling are counted.`;

const sellVsRentReason: ReasonOf<PropertyAssumptions> = (a, [sell, rentOut]) =>
  `Sold now${sell.endPosition > 0 ? `, with the money invested at ${plain(REINVESTMENT_RETURN_PERCENT)}% a year` : ""}, the home would ${leaves(sell.endPosition)} after ${counted(a.holdingYears, "year")}. Rented out until then and sold, it would ${leaves(rentOut.endPosition)}.`;

const renovateVsSellReason: ReasonOf<RenovateVsSellInputs> = (i, [asIs, renovated]) =>
  `Sold as it is, the home would ${leaves(asIs.endPosition)}. With the work done first it would ${leaves(renovated.endPosition)}, after ${dollars(i.renovationCost)} for the work and ${dollars(i.monthlyCarryingCost * i.monthsOfWork)} to run the home meanwhile.`;

const refinanceReason: ReasonOf<RefinanceInputs> = (i, [keep, next]) =>
  `What you pay over ${counted(i.yearsPlanned, "year")} plus what you would still owe comes to ${dollars(-next.endPosition)} with a new loan, fees included, and ${dollars(-keep.endPosition)} with your current one.`;

const insightFrom = <Inputs>(pair: PairOf<Inputs>, levers: readonly Lever<Inputs>[], reasonOf: ReasonOf<Inputs>, inputs: Inputs): DecisionInsight => ({
  reason: reasonOf(inputs, pair(inputs)),
  ...influenceFrom(pair, levers, inputs),
});

/** For a decision that has an answer; the inputs are the ones the answer was worked out from. */
export const rentVsBuyInsight = (a: PropertyAssumptions): DecisionInsight => insightFrom(rentVsBuyPair, RENT_VS_BUY, rentVsBuyReason, a);
export const sellVsRentInsight = (a: PropertyAssumptions): DecisionInsight => insightFrom(sellVsRentPair, SELL_VS_RENT, sellVsRentReason, a);
export const renovateVsSellInsight = (inputs: RenovateVsSellInputs): DecisionInsight => insightFrom(renovateVsSellPair, RENOVATE_VS_SELL, renovateVsSellReason, inputs);
export const refinanceInsight = (inputs: RefinanceInputs): DecisionInsight => insightFrom((i: RefinanceInputs) => refinancePair(i), REFINANCE, refinanceReason, inputs);

/** For the homepage's renovation sample, which weighs the cost of the work only against the value it adds. */
export const renovateOrWaitInfluence = (work: Work): Influence =>
  influenceFrom(({ renovationCost, valueAdded }) => [{ key: "wait", endPosition: 0 }, { key: "renovate_now", endPosition: valueAdded - renovationCost }], workLevers<Work>(), work);
