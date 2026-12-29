/**
 * lib/adjustmentRates.ts
 *
 * The rates an agent sets for one valuation: dollars per square foot, per
 * bedroom, per bathroom, and an amount for each feature they name. A rate is
 * the same for every sale. What it comes to at a sale is worked out here from
 * the difference between that home and the one being valued, so it follows
 * when a size or a rate changes. Where a sale has to be treated differently,
 * the agent enters the amount with a reason, and that amount stays.
 *
 * Evalative suggests no rate. A valuation without rates is left exactly as it is.
 */

import { amount, asRecord, asText, tidy } from "./listings";
import { MAX_COST } from "./netSheet";
import type { Adjustment, ValuationComparable, ValuationProperty } from "./valuations";

export const MAX_RATE_PER_SQFT = 10_000;
export const MAX_FEATURES = 8;
export const MAX_FEATURE_LENGTH = 40;

export interface FeatureRate {
  id: string;
  /** "Covered porch": what one home has and the other does not. */
  name: string;
  amount: number;
}

/** Only what the agent set is there. */
export interface AdjustmentRates {
  sqft?: number;
  bedroom?: number;
  bathroom?: number;
  features?: FeatureRate[];
}

type Home = Pick<ValuationComparable, "sqft" | "bedrooms" | "bathrooms">;
type Counted = "sqft" | "bedroom" | "bathroom";
export const COUNTED: readonly Counted[] = ["sqft", "bedroom", "bathroom"];
const FIGURE = { sqft: "sqft", bedroom: "bedrooms", bathroom: "bathrooms" } as const;
export const RATE_NAMES: Record<Counted, string> = { sqft: "size", bedroom: "bedrooms", bathroom: "bathrooms" };

const FEATURE = "feature:";
export const featureKey = (id: string): string => `${FEATURE}${id}`;
const isCounted = (key: string): key is Counted => COUNTED.some((counted) => counted === key);

/** How much more the sold home has than the one being valued. Null when either figure is missing. */
export function gapOf(key: Counted, home: Home, property: Home): number | null {
  const [own, subject] = [home[FIGURE[key]], property[FIGURE[key]]];
  return own === null || subject === null ? null : own - subject;
}

const countText = (value: number): string => value.toLocaleString("en-US", { maximumFractionDigits: 2 });

function gapText(key: Counted, gap: number): string {
  const more = gap > 0 ? "more" : "fewer";
  const size = Math.abs(gap);
  if (key === "sqft") return `${countText(size)} ${more} sq ft`;
  if (size === 0.5) return `Half a ${key} ${gap > 0 ? "more" : "less"}`;
  return `${countText(size)} ${more} ${size === 1 ? key : `${key}s`}`;
}

/** "Covered porch" after "No" is "covered porch"; "HVAC" stays as it is. */
const inSentence = (name: string): string => (/^[A-Z][a-z]/.test(name) ? `${name[0].toLowerCase()}${name.slice(1)}` : name);
export const featureText = (name: string, hasIt: boolean): string => (hasIt ? name : `No ${inSentence(name)}`);

/** The amount that belongs to one rate at one sale, or null when there is no difference to allow for. */
function amountAt(key: string, home: ValuationComparable, property: ValuationProperty, rates: AdjustmentRates): Adjustment | null {
  const id = `rate-${key}`;
  if (isCounted(key)) {
    const rate = rates[key];
    const gap = gapOf(key, home, property);
    if (rate === undefined || gap === null) return null;
    const value = -Math.round(gap * rate);
    return value === 0 ? null : { id, amount: value, reason: gapText(key, gap), rate: key };
  }
  const feature = rates.features?.find((entry) => featureKey(entry.id) === key);
  const hasIt = home.adjustments.find(({ rate }) => rate === key)?.hasIt;
  return feature === undefined || hasIt === undefined ? null : { id, amount: hasIt ? -feature.amount : feature.amount, reason: featureText(feature.name, hasIt), rate: key, hasIt };
}

const keysOf = (rates: AdjustmentRates): string[] => [...COUNTED.filter((key) => rates[key] !== undefined), ...(rates.features ?? []).map(({ id }) => featureKey(id))];

/** What the rates come to at one sale. An amount the agent set apart, with its reason, stays. */
export const ratedAdjustments = (home: ValuationComparable, property: ValuationProperty, rates: AdjustmentRates): Adjustment[] =>
  keysOf(rates).flatMap((key) => {
    const due = amountAt(key, home, property, rates);
    const kept = home.adjustments.find(({ rate }) => rate === key);
    // A size that is being corrected is empty for a moment: what the agent explained is still there after that.
    if (due === null) return kept?.exception !== undefined && isCounted(key) && gapOf(key, home, property) === null ? [kept] : [];
    return [kept?.exception === undefined ? due : { ...due, amount: kept.amount, exception: kept.exception }];
  });

/** What one rate would come to at a sale without its exception. Null when the rate is gone. */
export const dueAt = (home: ValuationComparable, property: ValuationProperty, rates: AdjustmentRates | undefined, key: string): number | null => (rates === undefined ? null : amountAt(key, home, property, rates)?.amount ?? null);

/** The homes with the rates applied to every sale. The amounts entered by hand stay, below them. */
export function withRates(comparables: readonly ValuationComparable[], property: ValuationProperty, rates: AdjustmentRates | undefined): ValuationComparable[] {
  return comparables.map((home) => {
    const own = home.adjustments.filter(({ rate }) => rate === undefined);
    if (home.kind !== "sold" || (rates === undefined && own.length === home.adjustments.length)) return home;
    return { ...home, adjustments: [...ratedAdjustments(home, property, rates ?? {}), ...own] };
  });
}

/** Which of the two homes has a feature; null when they do not differ in it. The rate does the rest. */
export function withFeature(home: Pick<ValuationComparable, "adjustments">, feature: FeatureRate, hasIt: boolean | null): Adjustment[] {
  const key = featureKey(feature.id);
  const others = home.adjustments.filter(({ rate }) => rate !== key);
  return hasIt === null ? others : [...others, { id: `rate-${key}`, amount: hasIt ? -feature.amount : feature.amount, reason: featureText(feature.name, hasIt), rate: key, hasIt }];
}

export const totalFor = (adjustments: readonly Pick<Adjustment, "amount">[]): number => adjustments.reduce((sum, { amount: value }) => sum + value, 0);

/** The sales a counted rate cannot be worked out for, because a figure is missing on the home or on the property. */
export const unratedBy = (key: Counted, sales: readonly ValuationComparable[], property: ValuationProperty, rates: AdjustmentRates | undefined): ValuationComparable[] =>
  (rates?.[key] === undefined ? [] : sales.filter((home) => gapOf(key, home, property) === null));

/** The adjustment as a client reads it, with why it differs from the rate. */
export const adjustmentText = ({ reason, exception }: Pick<Adjustment, "reason" | "exception">): string => (exception === undefined ? reason : `${reason} (${exception})`);

const dollars = (value: number): string => `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** The rates in words: "$50 per sq ft, $5,000 per bedroom, $4,000 for covered porch". */
export const ratesText = (rates: AdjustmentRates): string => [
  ...(rates.sqft === undefined ? [] : [`${dollars(rates.sqft)} per sq ft`]),
  ...(rates.bedroom === undefined ? [] : [`${dollars(rates.bedroom)} per bedroom`]),
  ...(rates.bathroom === undefined ? [] : [`${dollars(rates.bathroom)} per bathroom`]),
  ...(rates.features ?? []).map(({ name, amount: value }) => `${dollars(value)} for ${inSentence(name)}`),
].join(", ");

function parseFeature(raw: unknown): FeatureRate | null {
  const r = asRecord(raw);
  const id = asText(r.id);
  const name = tidy(asText(r.name), MAX_FEATURE_LENGTH);
  const value = amount(r.amount, MAX_COST, 1);
  return id === "" || name === "" || value === null ? null : { id, name, amount: value };
}

/** Undefined when nothing is set, so a valuation without rates has no trace of them. */
export function parseRates(raw: unknown): AdjustmentRates | undefined {
  const r = asRecord(raw);
  const [sqft, bedroom, bathroom] = [amount(r.sqft, MAX_RATE_PER_SQFT, 0.01), amount(r.bedroom, MAX_COST, 1), amount(r.bathroom, MAX_COST, 1)];
  const seen = new Set<string>();
  const features = (Array.isArray(r.features) ? r.features : []).map(parseFeature).filter((entry): entry is FeatureRate => entry !== null && !seen.has(entry.id) && Boolean(seen.add(entry.id))).slice(0, MAX_FEATURES);
  const rates: AdjustmentRates = { ...(sqft !== null && { sqft }), ...(bedroom !== null && { bedroom }), ...(bathroom !== null && { bathroom }), ...(features.length > 0 && { features }) };
  return Object.keys(rates).length === 0 ? undefined : rates;
}
