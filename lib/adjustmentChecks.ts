/**
 * lib/adjustmentChecks.ts
 *
 * Whether the sales of a valuation are adjusted alike. A buyer pays for the
 * same square foot at every home, so $44 at one sale and $73 at another needs
 * a reason. These are remarks for the agent: they change no figure, hold up no
 * approval and are never shown to a client.
 *
 * An amount that was entered by hand counts by what its reason says it is
 * for. A reason that names two things, or none of these, is left alone.
 */

import { RATE_NAMES, gapOf, ratedAdjustments, unratedBy } from "./adjustmentRates";
import { canonical } from "./agency/merge";
import { isUsedUp, usedSales } from "./valuationRange";
import type { Adjustment, Valuation, ValuationComparable, ValuationProperty } from "./valuations";

type Topic = keyof typeof RATE_NAMES;
const TOPICS: readonly Topic[] = ["sqft", "bedroom", "bathroom"];
const UNIT: Record<Topic, string> = { sqft: "per sq ft", bedroom: "per bedroom", bathroom: "per bathroom" };

export interface AdjustmentRemark {
  id: string;
  text: string;
}

/** Amounts are often rounded to the nearest $500, so this much says nothing about the rate behind them. */
const ROUNDING = 250;

const WORDS: Record<Topic, RegExp> = { sqft: /\b(sq\.? ?f(ee)?t|sqft|sf|square (feet|foot|footage)|living area|size|(larger|bigger|smaller) (home|house))\b/i, bedroom: /\bbed(room)?s?\b/i, bathroom: /\bbath(room)?s?\b/i };
/** "Remodeled bathroom" and "Larger lot, 900 sq ft" are about something else. */
const OTHER_THINGS = /\b(lot|yard|acres?|garage|pool|kitchen|shed|basement|porch|patio|deck|attic|remodel\w*|renovat\w*|updat\w*|upgrad\w*|new|newer|older|condition)\b/i;

function topicOf({ rate, reason }: Adjustment): Topic | null {
  if (rate !== undefined) return TOPICS.find((topic) => topic === rate) ?? null;
  const found = OTHER_THINGS.test(reason) ? [] : TOPICS.filter((topic) => WORDS[topic].test(reason));
  return found.length === 1 ? found[0] : null;
}

/** A reason that names this and something else. What is in it for this cannot be told. */
const isUnclear = (entry: Adjustment, topic: Topic): boolean => entry.rate === undefined && topicOf(entry) === null && WORDS[topic].test(entry.reason);

const dollars = (value: number): string => `$${Math.round(value).toLocaleString("en-US")}`;
const listText = (names: readonly string[]): string => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

interface Treatment {
  address: string;
  /** How much more the sold home has; never zero. */
  gap: number;
  amount: number;
  /** Also when the reason names something else beside it. */
  isAdjusted: boolean;
  /** The agent said why it is treated differently. */
  isExplained: boolean;
}

function treatmentsOf(topic: Topic, { comparables, property }: Pick<Valuation, "comparables" | "property">): Treatment[] {
  return usedSales({ comparables }).flatMap((home) => {
    const gap = gapOf(topic, home, property);
    const about = home.adjustments.filter((adjustment) => topicOf(adjustment) === topic);
    if (gap === null || gap === 0) return [];
    return [{ address: home.address, gap, amount: about.reduce((sum, { amount }) => sum + amount, 0), isAdjusted: about.length > 0 || home.adjustments.some((entry) => isUnclear(entry, topic)), isExplained: about.some(({ exception }) => exception !== undefined) }];
  });
}

const isWrongWay = ({ gap, amount }: Treatment): boolean => amount !== 0 && Math.sign(gap) === Math.sign(amount);
const perUnit = ({ gap, amount }: Treatment): number => Math.abs(amount / gap);

/** Whether one rate can be behind all of them, allowing for rounded amounts. */
function haveOneRate(treated: readonly Treatment[]): boolean {
  const lowest = Math.max(...treated.map(({ gap, amount }) => (Math.abs(amount) - ROUNDING) / Math.abs(gap)));
  const highest = Math.min(...treated.map(({ gap, amount }) => (Math.abs(amount) + ROUNDING) / Math.abs(gap)));
  return lowest <= highest;
}

function topicRemarks(topic: Topic, valuation: Pick<Valuation, "comparables" | "property">): AdjustmentRemark[] {
  const name = RATE_NAMES[topic];
  const open = treatmentsOf(topic, valuation).filter(({ isExplained }) => !isExplained);
  const wrong = open.filter(isWrongWay);
  const treated = open.filter((entry) => entry.amount !== 0 && !isWrongWay(entry));
  const smallest = Math.min(...treated.map(({ gap }) => Math.abs(gap)));
  const skipped = treated.length === 0 ? [] : open.filter(({ isAdjusted, gap }) => !isAdjusted && Math.abs(gap) >= smallest);
  const start = `${name[0].toUpperCase()}${name.slice(1)}`;
  return [
    ...(treated.length > 1 && !haveOneRate(treated) ? [{ id: `${topic}-uneven`, text: `${start}: the sales are not adjusted at one rate. ${treated.map((entry) => `${entry.address} is at ${dollars(perUnit(entry))} ${UNIT[topic]}`).join(", ")}.` }] : []),
    ...(skipped.length === 0 ? [] : [{ id: `${topic}-skipped`, text: `${start}: ${listText(skipped.map(({ address }) => address))} ${skipped.length === 1 ? "differs" : "differ"} as much as a sale you adjusted, and ${skipped.length === 1 ? "has" : "have"} no adjustment for it.` }]),
    ...wrong.map(({ address, gap }) => ({ id: `${topic}-way-${address}`, text: `${start}: ${address} has ${gap > 0 ? "more than" : "less than"} your client's home, and its price is moved ${gap > 0 ? "up" : "down"}. It is usually the other way.` })),
  ];
}

/** "No garage" and "Garage" are one feature. */
const featureOf = (reason: string): string => reason.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/^(no|extra|without|has) /, "");

/** One feature with two amounts, or twice at one sale. An amount with its reason is left alone. */
function featureRemarks(sales: readonly ValuationComparable[]): AdjustmentRemark[] {
  const byFeature = new Map<string, { address: string; reason: string; amount: number }[]>();
  sales.forEach(({ address, adjustments }) => adjustments.filter((entry) => entry.exception === undefined && topicOf(entry) === null).forEach(({ reason, amount }) => {
    const key = featureOf(reason);
    byFeature.set(key, [...(byFeature.get(key) ?? []), { address, reason, amount: Math.abs(amount) }]);
  }));
  return Array.from(byFeature).flatMap(([key, entries]) => {
    const isTwice = new Set(entries.map(({ address }) => address)).size < entries.length;
    const isUneven = new Set(entries.map(({ amount }) => amount)).size > 1;
    if (!isTwice && !isUneven) return [];
    return [{ id: `feature-${key}`, text: `“${entries[0].reason}” ${isTwice ? "is counted twice at one sale" : "has more than one amount"}: ${listText(entries.map(({ address, amount }) => `${dollars(amount)} at ${address}`))}.` }];
  });
}

function rateRemarks({ comparables, property, rates }: Pick<Valuation, "comparables" | "property" | "rates">): AdjustmentRemark[] {
  const sales = usedSales({ comparables });
  if (rates === undefined) return [];
  const isBehind = (home: ValuationComparable): boolean => canonical(ratedAdjustments(home, property, rates)) !== canonical(home.adjustments.filter(({ rate }) => rate !== undefined));
  const behind = sales.filter(isBehind).map(({ address }) => address);
  return [
    ...(behind.length === 0 ? [] : [{ id: NOT_APPLIED, text: `Your rates are not applied to ${listText(behind)} yet.` }]),
    ...TOPICS.filter((topic) => rates[topic] !== undefined).flatMap((topic) => {
      const unknown = unratedBy(topic, sales, property, rates).map(({ address }) => address);
      const twice = sales.filter(({ adjustments }) => { const about = adjustments.filter((entry) => topicOf(entry) === topic); return about.some(({ rate }) => rate !== undefined) && about.some(({ rate }) => rate === undefined); }).map(({ address }) => address);
      const name = RATE_NAMES[topic];
      const isSubjectUnknown = gapOf(topic, { sqft: 0, bedrooms: 0, bathrooms: 0 }, property) === null;
      return [
        ...(unknown.length === 0 ? [] : [{ id: `${topic}-unknown`, text: `Your rate for ${name} is not applied to ${listText(unknown)}: ${isSubjectUnknown ? "the property's" : unknown.length === 1 ? "its" : "their"} ${name} ${topic === "sqft" ? "is" : "are"} missing.` }]),
        ...(twice.length === 0 ? [] : [{ id: `${topic}-twice`, text: `${listText(twice)}: ${name} may be counted twice, by your rate and by an amount you entered.` }]),
      ];
    }),
  ];
}

export const NOT_APPLIED = "not-applied";

/** The amounts entered by hand that a new rate would count a second time. Where the rate comes to nothing, they stay. */
export const coveredByRate = (home: ValuationComparable, property: ValuationProperty, topics: readonly Topic[]): Adjustment[] =>
  home.adjustments.filter((entry) => { const topic = entry.rate === undefined ? topicOf(entry) : null; return topic !== null && topics.includes(topic) && (gapOf(topic, home, property) ?? 0) !== 0; });

/** What the agent should look at again. Empty when the sales are treated alike. */
export function adjustmentRemarks(valuation: Pick<Valuation, "comparables" | "property" | "rates">): AdjustmentRemark[] {
  const sales = usedSales(valuation);
  return [
    ...rateRemarks(valuation),
    ...TOPICS.flatMap((topic) => topicRemarks(topic, valuation)),
    ...featureRemarks(sales),
    ...valuation.comparables.filter(isUsedUp).map(({ address }) => ({ id: `price-${address}`, text: `${address}: the adjustments take away the whole price.` })),
  ];
}
