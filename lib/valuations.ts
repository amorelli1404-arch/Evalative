/**
 * lib/valuations.ts
 *
 * An agency's valuations: one comparative market analysis each, built step by
 * step for a client's home. It holds the property, the comparable homes the
 * agent has the right to use, their adjustments with a reason each, three
 * list prices, the seller's costs, and whether the agent approved it.
 *
 * Every figure is entered by the agent or read from a file they chose. A
 * figure nobody gave is null and shown as missing. Changing anything after
 * approval takes the approval back, so what a client is shown was approved
 * exactly as it stands.
 *
 * Stored data is external data: every field is checked on the way in, and a
 * damaged valuation is left out without costing the rest.
 */

import { MAX_KEPT } from "./keptLimit";
import { NO_PRICES, amount, asRecord, asText, isDay, price, tidy, type PriceOption } from "./listings";
import { EMPTY_COSTS, MAX_COMMISSION_PERCENT, MAX_COST, type NetSheetCosts } from "./netSheet";

export const MAX_VALUATIONS = 2000;
export const MAX_VALUATION_COMPARABLES = 50;
export const MAX_ADJUSTMENTS = 20;
export const MAX_ADDRESS_LENGTH = 120;
export const MAX_LOCALITY_LENGTH = 80;
export const MAX_REASON_LENGTH = 140;
export const MAX_SOURCE_LENGTH = 80;
export const MAX_AGENT_LENGTH = 80;

export const MAX_SQFT = 1_000_000;
export const MAX_ROOMS = 100;
export const MAX_DISTANCE_MILES = 1_000;
export const FIRST_YEAR_BUILT = 1600;
export const LAST_YEAR_BUILT = 2100;

export const VALUATION_STEPS = [
  { key: "property", label: "Property" },
  { key: "comparables", label: "Comparables" },
  { key: "adjustments", label: "Adjustments" },
  { key: "range", label: "Value range" },
  { key: "prices", label: "List prices" },
  { key: "proceeds", label: "Net proceeds" },
  { key: "approval", label: "Approval" },
] as const;
export type ValuationStep = (typeof VALUATION_STEPS)[number]["key"];
export const stepIndex = (step: ValuationStep): number => VALUATION_STEPS.findIndex(({ key }) => key === step);

/** The home being valued, as the agent describes it. */
export interface ValuationProperty {
  address: string;
  /** City and state; empty when left out. */
  locality: string;
  sqft: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  yearBuilt: number | null;
}

/** Dollars added to or taken off a comparable's price, and why. Never zero, never without a reason. */
export interface Adjustment {
  id: string;
  amount: number;
  reason: string;
}

export interface ValuationComparable {
  id: string;
  address: string;
  /** Whether the price was paid or is being asked. */
  kind: "sold" | "asking";
  price: number;
  /** YYYY-MM-DD; null when nobody gave it, and always null for a home that has not sold. */
  soldOn: string | null;
  sqft: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  distanceMiles: number | null;
  /** Where the agent has it from, for example the name of their MLS. */
  source: string;
  isIncluded: boolean;
  /** Why it is left out; empty while it is included. */
  leftOutReason: string;
  adjustments: Adjustment[];
}

export type NewComparable = Omit<ValuationComparable, "id" | "isIncluded" | "leftOutReason" | "adjustments">;

/** What step one asks for. */
export interface ValuationDetails {
  property: ValuationProperty;
  /** The saved property it was started from, or null. */
  propertyId: string | null;
  clientId: string | null;
  agent: string;
}

export interface Valuation extends ValuationDetails {
  id: string;
  /** The agent said they may use the comparables' data. */
  hasDataRights: boolean;
  comparables: ValuationComparable[];
  prices: Record<PriceOption, number | null>;
  costs: NetSheetCosts;
  /** Where the agent left off, and the last step they have opened. */
  step: ValuationStep;
  furthestStep: ValuationStep;
  /** The day the agent approved it, YYYY-MM-DD, or null. */
  approvedOn: string | null;
  addedAt: string;
  updatedAt: string;
}

export const EMPTY_PROPERTY: ValuationProperty = { address: "", locality: "", sqft: null, bedrooms: null, bathrooms: null, yearBuilt: null };
export const EMPTY_VALUATION_DETAILS: ValuationDetails = { property: EMPTY_PROPERTY, propertyId: null, clientId: null, agent: "" };

// ---------------------------------------------------------------------------
// Changing the list
// ---------------------------------------------------------------------------

/** The list with a new valuation, opened at the comparables. */
export function addValuation(list: readonly Valuation[], details: ValuationDetails, id: string, now: Date): Valuation[] {
  const at = now.toISOString();
  const added = parseValuation({ ...details, id, hasDataRights: false, comparables: [], prices: NO_PRICES, costs: EMPTY_COSTS, step: "comparables", furthestStep: "comparables", approvedOn: null, addedAt: at, updatedAt: at });
  return added === null || list.length >= MAX_VALUATIONS ? [...list] : [...list, added];
}

export type ValuationChange = Partial<Omit<Valuation, "id" | "addedAt" | "updatedAt" | "approvedOn" | "furthestStep">>;

/** Everything a client could be shown. Where the agent stands in the steps is not part of it. */
const contentOf = ({ property, propertyId, clientId, agent, hasDataRights, comparables, prices, costs }: Valuation): string =>
  JSON.stringify([property, propertyId, clientId, agent, hasDataRights, comparables, prices, costs]);

/** One valuation changed, checked again on the way in. A change to its content takes the approval back. */
export function changeValuation(valuation: Valuation, change: ValuationChange, now: Date): Valuation {
  const next = parseValuation({ ...valuation, ...change });
  if (next === null) return valuation;
  const furthestStep = stepIndex(next.step) > stepIndex(valuation.furthestStep) ? next.step : valuation.furthestStep;
  if (contentOf(next) === contentOf(valuation)) return { ...next, furthestStep };
  return { ...next, furthestStep, approvedOn: null, updatedAt: now.toISOString() };
}

export const updateValuation = (list: readonly Valuation[], id: string, change: (current: Valuation) => ValuationChange, now: Date): Valuation[] =>
  list.map((valuation) => (valuation.id === id ? changeValuation(valuation, change(valuation), now) : valuation));

/** `today` is the agent's own day. Call approvalGaps (lib/valuationRange.ts) first. */
export const approveValuation = (list: readonly Valuation[], id: string, today: string, now: Date): Valuation[] =>
  list.map((valuation) => (valuation.id === id ? { ...valuation, approvedOn: today, updatedAt: now.toISOString() } : valuation));

export const removeValuation = (list: readonly Valuation[], id: string): Valuation[] => list.filter((valuation) => valuation.id !== id);

/** What every source of comparables ends in: by hand, a file, and later a live provider. */
export const withComparables = (current: readonly ValuationComparable[], added: readonly (NewComparable & { id: string })[]): ValuationComparable[] =>
  [...current, ...added.map((comparable): ValuationComparable => ({ ...comparable, isIncluded: true, leftOutReason: "", adjustments: [] }))].slice(0, MAX_VALUATION_COMPARABLES);

export const changeComparable = (list: readonly ValuationComparable[], id: string, change: (current: ValuationComparable) => Partial<ValuationComparable>): ValuationComparable[] =>
  list.map((comparable) => (comparable.id === id ? { ...comparable, ...change(comparable) } : comparable));

// ---------------------------------------------------------------------------
// Reading the list
// ---------------------------------------------------------------------------

/** The one changed last first. */
export const sortValuations = (list: readonly Valuation[]): Valuation[] => [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
export const valuationsInProgress = (list: readonly Valuation[]): Valuation[] => sortValuations(list).filter((valuation) => valuation.approvedOn === null);
export const valuationOfProperty = (list: readonly Valuation[], propertyId: string | null): Valuation | null =>
  propertyId === null ? null : sortValuations(list).find((valuation) => valuation.propertyId === propertyId) ?? null;

const SUFFIXES: Record<string, string> = {
  street: "st", avenue: "ave", av: "ave", road: "rd", drive: "dr", lane: "ln", court: "ct", boulevard: "blvd", place: "pl", terrace: "ter", circle: "cir", parkway: "pkwy", highway: "hwy", trail: "trl", square: "sq",
  north: "n", south: "s", east: "e", west: "w",
};
const UNIT = /(?:\b(?:unit|apt|apartment|suite|ste)\b\.?\s*#?|#)\s*([a-z0-9-]+)/i;

/**
 * An address as it is compared: "12 Oak Street, Austin" and "12 oak st." are
 * the same home, "12 Oak St Unit 4" is another. The city is not compared, so
 * a match is shown to the agent to decide and never dropped in silence.
 */
export function addressKey(address: string): string {
  const unit = UNIT.exec(address)?.[1].toLowerCase() ?? "";
  const street = address.replace(UNIT, " ").split(",")[0].toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return `${street.split(" ").map((word) => SUFFIXES[word] ?? word).join(" ")}|${unit}`;
}

// ---------------------------------------------------------------------------
// Stored valuations
// ---------------------------------------------------------------------------

const idOf = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
const isStep = (value: unknown): value is ValuationStep => VALUATION_STEPS.some(({ key }) => key === value);
const listOf = <T>(value: unknown, parse: (raw: unknown) => T | null, max: number): T[] => (Array.isArray(value) ? value.map(parse).filter((item): item is T => item !== null).slice(0, max) : []);

function parseAdjustment(raw: unknown): Adjustment | null {
  const r = asRecord(raw);
  const id = idOf(r.id);
  const value = amount(r.amount, MAX_COST, -MAX_COST);
  const reason = tidy(asText(r.reason), MAX_REASON_LENGTH);
  return id === null || value === null || value === 0 || reason === "" ? null : { id, amount: value, reason };
}

function parseComparable(raw: unknown): ValuationComparable | null {
  const r = asRecord(raw);
  const id = idOf(r.id);
  const address = tidy(asText(r.address), MAX_ADDRESS_LENGTH);
  const paid = price(r.price);
  if (id === null || address === "" || paid === null) return null;
  const kind = r.kind === "sold" ? "sold" : "asking";
  const isIncluded = r.isIncluded !== false;
  return {
    id, address, kind, price: paid,
    soldOn: kind === "sold" && isDay(r.soldOn) ? r.soldOn : null,
    sqft: amount(r.sqft, MAX_SQFT, 1),
    bedrooms: amount(r.bedrooms, MAX_ROOMS),
    bathrooms: amount(r.bathrooms, MAX_ROOMS),
    distanceMiles: amount(r.distanceMiles, MAX_DISTANCE_MILES),
    source: tidy(asText(r.source), MAX_SOURCE_LENGTH),
    isIncluded,
    leftOutReason: isIncluded ? "" : tidy(asText(r.leftOutReason), MAX_REASON_LENGTH),
    adjustments: kind === "sold" ? listOf(r.adjustments, parseAdjustment, MAX_ADJUSTMENTS) : [],
  };
}

function parseProperty(raw: unknown): ValuationProperty {
  const r = asRecord(raw);
  return {
    address: tidy(asText(r.address), MAX_ADDRESS_LENGTH),
    locality: tidy(asText(r.locality), MAX_LOCALITY_LENGTH),
    sqft: amount(r.sqft, MAX_SQFT, 1),
    bedrooms: amount(r.bedrooms, MAX_ROOMS),
    bathrooms: amount(r.bathrooms, MAX_ROOMS),
    yearBuilt: amount(r.yearBuilt, LAST_YEAR_BUILT, FIRST_YEAR_BUILT),
  };
}

const time = (value: unknown): string => (typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : new Date(0).toISOString());

/** Null when it has no id or no address: there is nothing to value then. */
export function parseValuation(raw: unknown): Valuation | null {
  const r = asRecord(raw);
  const id = idOf(r.id);
  const property = parseProperty(r.property);
  if (id === null || property.address === "") return null;
  const prices = asRecord(r.prices);
  const costs = asRecord(r.costs);
  const step = isStep(r.step) ? r.step : "property";
  return {
    id, property,
    propertyId: idOf(r.propertyId),
    clientId: idOf(r.clientId),
    agent: tidy(asText(r.agent), MAX_AGENT_LENGTH),
    hasDataRights: r.hasDataRights === true,
    comparables: listOf(r.comparables, parseComparable, MAX_VALUATION_COMPARABLES),
    prices: { low: price(prices.low), middle: price(prices.middle), high: price(prices.high) },
    costs: {
      mortgagePayoff: amount(costs.mortgagePayoff, MAX_COST),
      commissionPercent: amount(costs.commissionPercent, MAX_COMMISSION_PERCENT),
      closingCosts: amount(costs.closingCosts, MAX_COST),
      otherCosts: amount(costs.otherCosts, MAX_COST),
    },
    step,
    furthestStep: isStep(r.furthestStep) ? r.furthestStep : step,
    approvedOn: isDay(r.approvedOn) ? r.approvedOn : null,
    addedAt: time(r.addedAt),
    updatedAt: time(r.updatedAt),
  };
}

export function parseValuations(raw: string | null): Valuation[] {
  try {
    const stored: unknown = JSON.parse(raw ?? "null");
    const seen = new Set<string>();
    return listOf(stored, parseValuation, MAX_KEPT).filter((valuation) => !seen.has(valuation.id) && Boolean(seen.add(valuation.id)));
  } catch {
    return [];
  }
}
