/**
 * lib/valuations.ts
 *
 * An agency's valuations: one comparative market analysis each, built step by
 * step for a client's home. It holds the property, the comparable homes the
 * agent has the right to use, their adjustments with a reason each, three
 * list prices, the seller's costs, and whether the agent approved it.
 *
 * Every figure is entered by the agent or read from a file they chose. A
 * figure nobody gave is null and shown as missing.
 *
 * Approving keeps a copy of everything a client could be shown. A valuation
 * counts as approved only while it still says the same as that copy, whoever
 * changed it and wherever; after a change the copy is what the client was
 * given, and the presentation made from it is out of date.
 *
 * Stored data is external data: every field is checked on the way in, and a
 * damaged valuation is left out without costing the rest.
 */

import { MAX_FEATURES, parseRates, withRates, type AdjustmentRates } from "./adjustmentRates";
import { MAX_KEPT } from "./keptLimit";
import { NO_PRICES, PRICE_OPTION_KEYS, amount, asRecord, asText, costAndCompFigures, isDay, price, tidy, type PriceOption } from "./listings";
import { readPropertyType, type PropertyType } from "./propertyTypes";
import { EMPTY_COSTS, MAX_COMMISSION_PERCENT, MAX_COST, type NetSheetCosts } from "./netSheet";

export const MAX_VALUATIONS = MAX_KEPT;
export const MAX_VALUATION_COMPARABLES = 50;
/** By hand, at one home. What the rates come to is beside it. */
export const MAX_ADJUSTMENTS = 20;
const MAX_RATED = MAX_FEATURES + 3;
export const MAX_ADDRESS_LENGTH = 120;
export const MAX_LOCALITY_LENGTH = 80;
export const MAX_REASON_LENGTH = 140;
export const MAX_SOURCE_LENGTH = 80;
export const MAX_AGENT_LENGTH = 80;
export const MAX_NEXT_STEPS = 8;
export const MAX_NEXT_STEP_LENGTH = 140;
export const MAX_OPENING_LENGTH = 600;
export const MAX_PRICE_NOTE_LENGTH = 200;

/** What a new presentation ends with, until the agent writes their own. */
export const DEFAULT_NEXT_STEPS: readonly string[] = [
  "Agree on the list price.",
  "Confirm the costs of the sale.",
  "Choose a day to sign the listing agreement.",
  "Choose the days for the photos and for going on the market.",
];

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
  /** Left out while nobody gave it. */
  propertyType?: PropertyType;
}

/** Dollars added to or taken off a comparable's price, and why. Never without a reason, and zero only as an exception to a rate. */
export interface Adjustment {
  id: string;
  amount: number;
  reason: string;
  /** The rate it comes from (lib/adjustmentRates.ts). Left out for an amount the agent entered. */
  rate?: string;
  /** Why this sale gets another amount than the rate. */
  exception?: string;
  /** For a named feature: whether the sold home has it, or the one being valued. */
  hasIt?: boolean;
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
  /** Left out when it is not known. */
  propertyType?: PropertyType;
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

/** Everything a client could be shown, and what an approval is about. Where the agent stands in the steps is not part of it. */
export interface ValuationContent extends ValuationDetails {
  /** The agent said they may use the comparables' data. */
  hasDataRights: boolean;
  comparables: ValuationComparable[];
  prices: Record<PriceOption, number | null>;
  /** Which of the three prices the agent recommends; null until they choose one. */
  recommended: PriceOption | null;
  costs: NetSheetCosts;
  /** What the client does next, one line each, in the agent's words. */
  nextSteps: string[];
  /** The agent's own rates, applied to every sale. Left out when there are none. */
  rates?: AdjustmentRates;
  /** How the presentation opens, in the agent's words. Left out while there is none. */
  opening?: string;
  /** Why each list price, in the agent's words. */
  priceNotes?: PriceNotes;
}

export type PriceNotes = Partial<Record<PriceOption, string>>;

/** The day the agent approved it, YYYY-MM-DD, and what they approved. */
export interface Approval {
  on: string;
  content: ValuationContent;
}

export interface Valuation extends ValuationContent {
  id: string;
  /** Where the agent left off, and the last step they have opened. */
  step: ValuationStep;
  furthestStep: ValuationStep;
  /** The last approval, also when the valuation was changed after it. */
  approval: Approval | null;
  /** The day of that approval while it still holds, or null. */
  approvedOn: string | null;
  /** The versions approved before that one, the newest first. Left out when there are none. */
  earlierApprovals?: Approval[];
  /** The day it was approved for the first time, for the home and client it is approved for now. Kept since 2026-12-30; for older ones see firstApproval. */
  firstApprovedOn?: string;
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
  const added = parseValuation({ ...details, id, hasDataRights: false, comparables: [], prices: NO_PRICES, recommended: null, costs: EMPTY_COSTS, nextSteps: DEFAULT_NEXT_STEPS, step: "comparables", furthestStep: "comparables", approval: null, addedAt: at, updatedAt: at });
  return added === null || list.length >= MAX_VALUATIONS ? [...list] : [...list, added];
}

export type ValuationChange = Partial<Omit<Valuation, "id" | "addedAt" | "updatedAt" | "approval" | "approvedOn" | "furthestStep" | "earlierApprovals" | "firstApprovedOn">>;

const contentOf = ({ property, propertyId, clientId, agent, hasDataRights, comparables, prices, recommended, costs, nextSteps, rates, opening, priceNotes }: ValuationContent): ValuationContent =>
  ({ property, propertyId, clientId, agent, hasDataRights, comparables, prices, recommended, costs, nextSteps, ...(rates !== undefined && { rates }), ...(opening !== undefined && { opening }), ...(priceNotes !== undefined && { priceNotes }) });

/** Both were read by parseContent, which writes the fields in one order, so equal contents have equal text. */
export const isSameContent = (a: ValuationContent, b: ValuationContent): boolean => JSON.stringify(contentOf(a)) === JSON.stringify(contentOf(b));

/** One valuation changed, checked again on the way in. A change to its content takes the approval back; the copy stays. */
export function changeValuation(valuation: Valuation, change: ValuationChange, now: Date): Valuation {
  const changed = parseValuation({ ...valuation, ...change });
  if (changed === null) return valuation;
  // The rates follow the figures they are worked out from.
  const isRated = "comparables" in change || "property" in change || "rates" in change;
  const next = isRated ? parseValuation({ ...changed, comparables: withRates(changed.comparables, changed.property, changed.rates) }) ?? changed : changed;
  const furthestStep = stepIndex(next.step) > stepIndex(valuation.furthestStep) ? next.step : valuation.furthestStep;
  return { ...next, furthestStep, updatedAt: isSameContent(next, valuation) ? valuation.updatedAt : now.toISOString() };
}

export const updateValuation = (list: readonly Valuation[], id: string, change: (current: Valuation) => ValuationChange, now: Date): Valuation[] =>
  list.map((valuation) => (valuation.id === id ? changeValuation(valuation, change(valuation), now) : valuation));

/** What was entered for the home being valued, by name. The commission and the next steps are agreed with the client, so they are not among them. */
export const homeFigures = ({ prices, costs, comparables, rates }: ValuationContent): string[] =>
  [...(PRICE_OPTION_KEYS.some((key) => prices[key] !== null) ? ["list prices"] : []), ...costAndCompFigures(costs, comparables.length), ...(rates === undefined ? [] : ["adjustment rates"])];

/** The change that takes all of those away, for a valuation that turns to another home. The right to use data is confirmed again with new homes. */
export const withoutHomeFigures = ({ costs }: Pick<ValuationContent, "costs">): ValuationChange =>
  ({ hasDataRights: false, comparables: [], rates: undefined, opening: undefined, priceNotes: undefined, prices: NO_PRICES, recommended: null, costs: { ...EMPTY_COSTS, commissionPercent: costs.commissionPercent } });

/** Older versions are kept as far as they fit: a record on the server may have 400,000 bytes, the valuation itself included. */
const MAX_EARLIER = 5;
const MAX_EARLIER_LENGTH = 100_000;

/** The newest versions, as many as there is room for. */
export const keptVersions = (versions: readonly Approval[]): Approval[] =>
  versions.slice(0, MAX_EARLIER).filter((_, index, all) => JSON.stringify(all.slice(0, index + 1)).length <= MAX_EARLIER_LENGTH);

/** The versions before a new approval. One that said the same is not a version of its own. */
function versionsBefore({ approval, earlierApprovals = [], ...valuation }: Valuation): Approval[] {
  if (approval === null) return [];
  return keptVersions(isSameContent(approval.content, valuation) ? earlierApprovals : [approval, ...earlierApprovals]);
}

/** One record can turn to another home or client. A saved property stays itself when its address is corrected, and a client who is only named now is nobody else. */
const isSameWork = (a: ValuationContent, b: ValuationContent): boolean =>
  ((a.propertyId !== null && a.propertyId === b.propertyId) || addressKey(a.property.address) === addressKey(b.property.address))
  && (a.clientId === null || b.clientId === null || a.clientId === b.clientId);

/** The first day a client could have been shown what was approved last, as far as the versions that are kept go back. One about another home does not count. Null before any approval. */
export const firstApproval = ({ firstApprovedOn, approval, earlierApprovals = [] }: Pick<Valuation, "firstApprovedOn" | "approval" | "earlierApprovals">): string | null =>
  firstApprovedOn ?? (approval === null ? null : [approval, ...earlierApprovals.filter(({ content }) => isSameWork(content, approval.content))].map(({ on }) => on).sort()[0]);

/** `today` is the agent's own day. Call approvalGaps (lib/valuationRange.ts) first. */
export const approveValuation = (list: readonly Valuation[], id: string, today: string, now: Date): Valuation[] =>
  list.map((valuation) => {
    if (valuation.id !== id) return valuation;
    const { earlierApprovals: _before, ...rest } = valuation;
    const earlier = versionsBefore(valuation);
    const first = valuation.approval !== null && isSameWork(valuation.approval.content, valuation) ? firstApproval(valuation) : null;
    return { ...rest, approval: { on: today, content: contentOf(valuation) }, approvedOn: today, firstApprovedOn: first ?? today, updatedAt: now.toISOString(), ...(earlier.length > 0 && { earlierApprovals: earlier }) };
  });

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
  const rate = asText(r.rate);
  const exception = rate === "" ? "" : tidy(asText(r.exception), MAX_REASON_LENGTH);
  if (id === null || value === null || reason === "" || (value === 0 && exception === "")) return null;
  return { id, amount: value, reason, ...(rate !== "" && { rate }), ...(exception !== "" && { exception }), ...(rate !== "" && typeof r.hasIt === "boolean" && { hasIt: r.hasIt }) };
}

function parseComparable(raw: unknown): ValuationComparable | null {
  const r = asRecord(raw);
  const id = idOf(r.id);
  const address = tidy(asText(r.address), MAX_ADDRESS_LENGTH);
  const paid = price(r.price);
  if (id === null || address === "" || paid === null) return null;
  const kind = r.kind === "sold" ? "sold" : "asking";
  const isIncluded = r.isIncluded !== false;
  const propertyType = readPropertyType(asText(r.propertyType));
  return {
    id, address, kind, price: paid,
    soldOn: kind === "sold" && isDay(r.soldOn) ? r.soldOn : null,
    sqft: amount(r.sqft, MAX_SQFT, 1),
    bedrooms: amount(r.bedrooms, MAX_ROOMS),
    bathrooms: amount(r.bathrooms, MAX_ROOMS),
    distanceMiles: amount(r.distanceMiles, MAX_DISTANCE_MILES),
    ...(propertyType !== null && { propertyType }),
    source: tidy(asText(r.source), MAX_SOURCE_LENGTH),
    isIncluded,
    leftOutReason: isIncluded ? "" : tidy(asText(r.leftOutReason), MAX_REASON_LENGTH),
    adjustments: kind === "sold" ? listOf(r.adjustments, parseAdjustment, MAX_ADJUSTMENTS + MAX_RATED) : [],
  };
}

function parseProperty(raw: unknown): ValuationProperty {
  const r = asRecord(raw);
  const propertyType = readPropertyType(asText(r.propertyType));
  return {
    address: tidy(asText(r.address), MAX_ADDRESS_LENGTH),
    locality: tidy(asText(r.locality), MAX_LOCALITY_LENGTH),
    sqft: amount(r.sqft, MAX_SQFT, 1),
    bedrooms: amount(r.bedrooms, MAX_ROOMS),
    bathrooms: amount(r.bathrooms, MAX_ROOMS),
    yearBuilt: amount(r.yearBuilt, LAST_YEAR_BUILT, FIRST_YEAR_BUILT),
    ...(propertyType !== null && { propertyType }),
  };
}

const time = (value: unknown): string => (typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : new Date(0).toISOString());

const isPriceOption = (value: unknown): value is PriceOption => PRICE_OPTION_KEYS.some((key) => key === value);
export const tidySteps = (lines: readonly unknown[]): string[] => lines.map((line) => tidy(asText(line), MAX_NEXT_STEP_LENGTH)).filter((line) => line !== "").slice(0, MAX_NEXT_STEPS);

/** Null without an address: there is nothing to value then. `missingSteps` stands in where the next steps were never kept. */
function parseContent(raw: unknown, missingSteps: readonly string[]): ValuationContent | null {
  const r = asRecord(raw);
  const property = parseProperty(r.property);
  if (property.address === "") return null;
  const prices = asRecord(r.prices);
  const costs = asRecord(r.costs);
  const kept = { low: price(prices.low), middle: price(prices.middle), high: price(prices.high) };
  const rates = parseRates(r.rates);
  const opening = asText(r.opening).trim().slice(0, MAX_OPENING_LENGTH);
  const notes = asRecord(r.priceNotes);
  // A reason for a price that is gone goes with it.
  const priceNotes: PriceNotes = Object.fromEntries(PRICE_OPTION_KEYS.map((key) => [key, tidy(asText(notes[key]), MAX_PRICE_NOTE_LENGTH)] as const).filter(([key, note]) => note !== "" && kept[key] !== null));
  return {
    property,
    propertyId: idOf(r.propertyId),
    clientId: idOf(r.clientId),
    agent: tidy(asText(r.agent), MAX_AGENT_LENGTH),
    hasDataRights: r.hasDataRights === true,
    comparables: listOf(r.comparables, parseComparable, MAX_VALUATION_COMPARABLES),
    prices: kept,
    // A price that was taken out can no longer be the one that is recommended.
    recommended: isPriceOption(r.recommended) && kept[r.recommended] !== null ? r.recommended : null,
    costs: {
      mortgagePayoff: amount(costs.mortgagePayoff, MAX_COST),
      commissionPercent: amount(costs.commissionPercent, MAX_COMMISSION_PERCENT),
      closingCosts: amount(costs.closingCosts, MAX_COST),
      otherCosts: amount(costs.otherCosts, MAX_COST),
    },
    nextSteps: Array.isArray(r.nextSteps) ? tidySteps(r.nextSteps) : [...missingSteps],
    ...(rates !== undefined && { rates }),
    ...(opening !== "" && { opening }),
    ...(Object.keys(priceNotes).length > 0 && { priceNotes }),
  };
}

/** A valuation approved before copies were kept stands as it was approved: a change took its approval away. */
function parseApproval(raw: unknown, approvedOn: unknown, content: ValuationContent): Approval | null {
  const r = asRecord(raw);
  const kept = isDay(r.on) ? parseContent(r.content, []) : null;
  if (kept !== null && isDay(r.on)) return { on: r.on, content: kept };
  return isDay(approvedOn) ? { on: approvedOn, content } : null;
}

function parseEarlier(raw: unknown): Approval | null {
  const r = asRecord(raw);
  const content = parseContent(r.content, []);
  return isDay(r.on) && content !== null ? { on: r.on, content } : null;
}

/** Null when it has no id or no address. */
export function parseValuation(raw: unknown): Valuation | null {
  const r = asRecord(raw);
  const id = idOf(r.id);
  // Next steps nobody saw are not part of what was approved.
  const content = parseContent(raw, isDay(r.approvedOn) ? [] : DEFAULT_NEXT_STEPS);
  if (id === null || content === null) return null;
  const approval = parseApproval(r.approval, r.approvedOn, content);
  const earlier = approval === null ? [] : listOf(r.earlierApprovals, parseEarlier, MAX_EARLIER);
  const step = isStep(r.step) ? r.step : "property";
  return {
    ...content, id, step,
    furthestStep: isStep(r.furthestStep) ? r.furthestStep : step,
    approval,
    approvedOn: approval !== null && isSameContent(approval.content, content) ? approval.on : null,
    ...(approval !== null && isDay(r.firstApprovedOn) && { firstApprovedOn: r.firstApprovedOn }),
    addedAt: time(r.addedAt),
    updatedAt: time(r.updatedAt),
    ...(earlier.length > 0 && { earlierApprovals: earlier }),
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
