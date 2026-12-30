/**
 * lib/agencyResults.ts
 *
 * What an agency's work came to in a month or quarter, for its owners: homes
 * valued, listings won, sold and ended, how long they took, what they sold for
 * against their first price, and the commission in the pipeline.
 *
 * Everything counts from one day that is on the record, and nothing is worked
 * out for a day that is missing. Every figure comes with the records behind it
 * and with those left out, each with its reason. The Dashboard's month
 * (lib/agencyMonth.ts) reads the same days.
 *
 * A median or a percentage needs MIN_SAMPLE records. There is no score and no
 * order by result. Removed records count nowhere.
 */

import { daysBetween } from "./dataConfidence";
import { groupBy } from "./groupBy";
import { LISTING_ENDINGS, LISTING_STAGES, isBeforeSigning, isEndedUnsold, isOpenListing, isSoldListing, type Listing, type ListingStage } from "./listings";
import { MIN_SAMPLE, areaKey, areasOf, daysBefore, homeAreaOf, mayBeHome, type MarketRecord, type PropertyAddress } from "./marketRecords";
import { commissionAt } from "./netSheet";
import { valuationForListing, valuationsByProperty } from "./presentedValuation";
import { pricesSince } from "./priceHistory";
import { median } from "./pricingStrategy";
import { agentNamed } from "./profit/closedDeals";
import { isIn, type Period } from "./profit/periods";
import type { AgentRef } from "./profit/types";
import { isSameHome } from "./sameHome";
import { formatAsOf } from "./sourceMeta";
import { addressKey, firstApproval, type Valuation } from "./valuations";

/** How a listing ended without a sale is kept since this day. A share of sold listings from before it would leave the unsold ones out. */
export const ENDINGS_SINCE = "2026-12-30";
/** How long a home has to be signed after its valuation, in the share that can be compared between periods. */
export const SIGNED_WITHIN_DAYS = 90;
/** A file and the agent can have the closing a few days apart. */
export const SALE_MATCH_DAYS = 7;

/** Why a record is in no period, or in no figure. */
export const GAPS = {
  signedDay: "No day of the agreement",
  signedFuture: "The signing day is still to come",
  signedStage: "It has a signing day but is still a lead or an appointment",
  closedDay: "No closing day",
  closedFuture: "Closed, with a closing day still to come",
  endedDay: "No day it ended",
  endedFuture: "Ended, with a day still to come",
  listedDay: "No day it went on the market",
  contractDay: "No day it went under contract",
  dayOrder: "Its days are out of order",
  soldPrice: "No sold price",
  originalPrice: "No original list price",
} as const;
export type Gap = keyof typeof GAPS;

/** The day something counts on, or why it has none. */
export type Dated = { on: string } | { gap: Gap };

const dated = (day: string | null | undefined, today: string, missing: Gap, future: Gap): Dated =>
  day === null || day === undefined ? { gap: missing } : day > today ? { gap: future } : { on: day };

/** One that was signed stays won, whatever was chosen as its ending. */
const isNeverWon = ({ endedAs, signedOn }: Pick<Listing, "endedAs" | "signedOn">): boolean => endedAs === "lost" && signedOn === null;

/** Null for a listing that was never won. */
export function signedDay(listing: Pick<Listing, "stage" | "endedAs" | "signedOn">, today: string): Dated | null {
  if (isBeforeSigning(listing)) return listing.signedOn === null ? null : { gap: "signedStage" };
  return isNeverWon(listing) ? null : dated(listing.signedOn, today, "signedDay", "signedFuture");
}

/** Null for a listing that has not sold. One that ended without a sale never counts as closed. */
export const closedDay = (listing: Pick<Listing, "stage" | "endedAs" | "closesOn">, today: string): Dated | null =>
  isSoldListing(listing) ? dated(listing.closesOn, today, "closedDay", "closedFuture") : null;

/** Null also for one that was never won: that is no listing that failed to sell. */
const endedDay = (listing: Listing, today: string): Dated | null => (isEndedUnsold(listing) && !isNeverWon(listing) ? dated(listing.endedOn, today, "endedDay", "endedFuture") : null);

export const isDayIn = (period: Pick<Period, "from" | "to">, day: Dated | null): boolean => day !== null && "on" in day && isIn(period, day.on);
/** The day a valuation counts on: approving it again does not move it to another month. */
export function approvedDay(valuation: Valuation, today: string): Dated | null {
  const on = firstApproval(valuation);
  return on === null || on > today ? null : { on };
}

// ---------------------------------------------------------------------------
// The records, read once
// ---------------------------------------------------------------------------

export interface ResultRecord {
  kind: "listing" | "valuation";
  id: string;
  /** The address; null when the listing's property is not on hand. */
  title: string | null;
  area: string | null;
  clientId: string | null;
  /** The agent as typed on the record. */
  agent: string;
  /** The member it counts for. Null when nobody of the team matches. */
  person: string | null;
}

export interface CountedRecord {
  record: ResultRecord;
  /** The day it counts on. Null for what is about now. */
  on: string | null;
  /** Days, a percentage or dollars, as the figure is. */
  value?: number;
  note?: string;
}

export interface LeftOutRecord {
  record: ResultRecord;
  reason: string;
}

export interface Figure {
  counted: CountedRecord[];
  leftOut: LeftOutRecord[];
}

interface ListingFacts {
  listing: Listing;
  record: ResultRecord;
  home: PropertyAddress | null;
  /** The same sale in the imported files. */
  sale: MarketRecord | null;
}

interface ValuationFacts {
  valuation: Valuation;
  record: ResultRecord;
  on: string;
}

type Outcome = "signed" | "notWon" | "open" | "signedBefore" | "noDay";

/** A home valued for one client, from its first approved valuation. */
interface ValuedHome {
  record: ResultRecord;
  on: string;
  outcome: Outcome;
  signedOn: string | null;
}

export interface ResultsBook {
  today: string;
  listings: readonly ListingFacts[];
  valuations: readonly ValuationFacts[];
  homes: readonly ValuedHome[];
  sales: readonly MarketRecord[];
}

export interface ResultsInput {
  listings: readonly Listing[];
  valuations: readonly Valuation[];
  marketRecords: readonly MarketRecord[];
  today: string;
  homeOf: (propertyId: string) => PropertyAddress | null;
  team: readonly AgentRef[];
  /** Who looks after a record, for one that names no agent. */
  assignedTo: (kind: ResultRecord["kind"], id: string) => string | null;
}

export const recordOfListing = ({ id, clientId, agent }: Listing, home: PropertyAddress | null, person: string | null = null): ResultRecord =>
  ({ kind: "listing", id, title: home?.title ?? null, area: home === null ? null : homeAreaOf(home), clientId, agent, person });

/** Of what was approved, where there is an approval: the valuation can be about another home by now. */
export function recordOfValuation(valuation: Valuation, person: string | null = null): ResultRecord {
  const { property, clientId, agent } = valuation.approval?.content ?? valuation;
  return { kind: "valuation", id: valuation.id, title: property.address, area: homeAreaOf({ title: property.address, locality: property.locality }), clientId, agent, person };
}

/** The agent typed on the record goes first: whoever did the work keeps it when the client moves to a colleague. */
function personFinder({ team, assignedTo }: Pick<ResultsInput, "team" | "assignedTo">) {
  const known = new Map<string, string | null>();
  const members = new Set(team.map(({ id }) => id));
  return (kind: ResultRecord["kind"], id: string, typed: string): string | null => {
    if (typed.trim() === "") {
      const person = assignedTo(kind, id);
      return members.has(person) ? person : null;
    }
    if (!known.has(typed)) known.set(typed, agentNamed(typed, team).id);
    return known.get(typed) ?? null;
  };
}

const daysApart = (a: string, b: string): number => (a <= b ? daysBetween(a, b) : daysBetween(b, a)) ?? Infinity;

function saleFinder(sales: readonly MarketRecord[]) {
  const byAddress = groupBy(sales, ({ address }) => [addressKey(address)]);
  return (home: PropertyAddress | null, closesOn: string | null): MarketRecord | null => {
    if (home === null || closesOn === null) return null;
    const near = (byAddress.get(addressKey(home.title)) ?? []).filter((sale) => mayBeHome(home, sale) && daysApart(sale.soldOn ?? "", closesOn) <= SALE_MATCH_DAYS);
    return [...near].sort((a, b) => daysApart(a.soldOn ?? "", closesOn) - daysApart(b.soldOn ?? "", closesOn))[0] ?? null;
  };
}

// ---------------------------------------------------------------------------
// From a valuation to a listing
// ---------------------------------------------------------------------------

/** What became of a home after the day it was valued. */
function outcomeAfter(on: string, listings: readonly Listing[], today: string): Pick<ValuedHome, "outcome" | "signedOn"> {
  // A listing that was over before the valuation is another story.
  const since = listings.filter((listing) => isOpenListing(listing) || (listing.closesOn ?? listing.endedOn ?? on) >= on).map((listing) => ({ listing, signed: signedDay(listing, today) }));
  const days = since.flatMap(({ signed }) => (signed !== null && "on" in signed ? [signed.on] : [])).sort();
  if (days.some((day) => day < on)) return { outcome: "signedBefore", signedOn: null };
  if (days.length > 0) return { outcome: "signed", signedOn: days[0] };
  if (since.some(({ signed }) => signed !== null && "gap" in signed && signed.gap === "signedDay")) return { outcome: "noDay", signedOn: null };
  const isLost = since.length > 0 && since.every(({ listing }) => isEndedUnsold(listing));
  return { outcome: isLost ? "notWon" : "open", signedOn: null };
}

const isSameClient = (a: string | null, b: string | null): boolean => a === null || b === null || a === b;

const approvedContent = ({ valuation }: ValuationFacts) => valuation.approval?.content ?? valuation;

/** What makes two valuations one home. A typed address is the saved property that another valuation of that home names. */
function homeKeyFinder(valuations: readonly ValuationFacts[]) {
  const saved = groupBy(valuations.filter((facts) => approvedContent(facts).propertyId !== null), (facts) => [addressKey(approvedContent(facts).property.address)]);
  return (facts: ValuationFacts): string => {
    const { propertyId, property } = approvedContent(facts);
    if (propertyId !== null) return propertyId;
    const key = addressKey(property.address);
    const home = { title: property.address, locality: property.locality };
    const same = saved.get(key)?.map(approvedContent).find((other) => isSameHome(home, { title: other.property.address, locality: other.property.locality }));
    return same?.propertyId ?? `${key}|${facts.record.area}`;
  };
}

/** Each home once for each client, from the first day it was valued. */
function valuedHomes(valuations: readonly ValuationFacts[], listings: readonly ListingFacts[], today: string): ValuedHome[] {
  const byProperty = groupBy(listings, ({ listing }) => [listing.propertyId]);
  const byAddress = groupBy(listings, ({ home }) => (home === null ? [] : [addressKey(home.title)]));
  const keyOf = homeKeyFinder(valuations);
  const homes = groupBy(valuations, (facts) => [keyOf(facts)]);
  return Array.from(homes.values()).flatMap((all) => {
    const inOrder = [...all].sort((a, b) => a.on.localeCompare(b.on));
    // One that names no client belongs with the first that does.
    const firstClient = inOrder.find(({ record }) => record.clientId !== null)?.record.clientId ?? null;
    return Array.from(groupBy(inOrder, ({ record }) => [record.clientId ?? firstClient]).entries()).map(([clientId, [first]]) => {
      const { propertyId, property } = approvedContent(first);
      const address = { title: property.address, locality: property.locality };
      const own = propertyId !== null
        ? byProperty.get(propertyId) ?? []
        : (byAddress.get(addressKey(property.address)) ?? []).filter(({ home }) => home !== null && isSameHome(address, home));
      const listed = own.filter(({ listing }) => isSameClient(listing.clientId, clientId)).map(({ listing }) => listing);
      return { record: { ...first.record, clientId }, on: first.on, ...outcomeAfter(first.on, listed, today) };
    });
  });
}

/** Everything read once; each period and each group is a part of it. */
export function resultsBook(input: ResultsInput): ResultsBook {
  const { today, homeOf } = input;
  const personOf = personFinder(input);
  const sales = input.marketRecords.filter(({ kind }) => kind === "sold");
  const saleOf = saleFinder(sales);
  const listings = input.listings.map((listing): ListingFacts => {
    const home = homeOf(listing.propertyId);
    return { listing, home, record: recordOfListing(listing, home, personOf("listing", listing.id, listing.agent)), sale: isSoldListing(listing) ? saleOf(home, listing.closesOn) : null };
  });
  const valuations = input.valuations.flatMap((valuation): ValuationFacts[] => {
    const day = approvedDay(valuation, today);
    if (day === null || !("on" in day)) return [];
    return [{ valuation, on: day.on, record: recordOfValuation(valuation, personOf("valuation", valuation.id, (valuation.approval?.content ?? valuation).agent)) }];
  });
  return { today, listings, valuations, homes: valuedHomes(valuations, listings, today), sales };
}

/** The same book for each person, team or area. What `keyOf` does not know is under null. */
export function booksBy(book: ResultsBook, keyOf: (record: ResultRecord) => string | null): ReadonlyMap<string | null, ResultsBook> {
  const own = <T extends { record: ResultRecord }>(list: readonly T[]) => groupBy(list, ({ record }) => [keyOf(record)]);
  const [listings, valuations, homes] = [own(book.listings), own(book.valuations), own(book.homes)];
  const keys = new Set([...Array.from(listings.keys()), ...Array.from(valuations.keys()), ...Array.from(homes.keys())]);
  return new Map(Array.from(keys).map((key) => [key, { ...book, listings: listings.get(key) ?? [], valuations: valuations.get(key) ?? [], homes: homes.get(key) ?? [] }]));
}

// ---------------------------------------------------------------------------
// One period
// ---------------------------------------------------------------------------

/** From MIN_SAMPLE records on. */
export interface Measured extends Figure {
  median: number | null;
  average: number | null;
}

export interface ValuedHomes extends Figure {
  signed: number;
  notWon: number;
  open: number;
  /** Of the homes valued at least SIGNED_WITHIN_DAYS ago: how many were signed within that time. */
  within: { signed: number; homes: number; counted: CountedRecord[] };
}

export interface PeriodResults {
  approved: Figure;
  valued: ValuedHomes;
  won: Figure;
  sold: Figure;
  ended: Figure;
  toContract: Measured;
  toClosing: Measured;
  priceKept: Measured;
}

/** In percent. Null below MIN_SAMPLE: a count says more then. */
export const shareOf = (count: number, total: number): number | null => (total < MIN_SAMPLE ? null : (count / total) * 100);

const lastFirst = (a: CountedRecord, b: CountedRecord): number => (b.on ?? "").localeCompare(a.on ?? "");

/** Listings by the day `dayOf` reads. One without a day can be in any period, so it is left out of each. */
function listingsIn(facts: readonly ListingFacts[], period: Period, dayOf: (listing: Listing) => Dated | null, noteOf?: (listing: Listing) => string): Figure {
  const days = facts.map(({ listing, record }) => ({ listing, record, day: dayOf(listing) }));
  return {
    counted: days.flatMap(({ listing, record, day }): CountedRecord[] => (day !== null && "on" in day && isDayIn(period, day) ? [{ record, on: day.on, ...(noteOf && { note: noteOf(listing) }) }] : [])).sort(lastFirst),
    leftOut: days.flatMap(({ record, day }) => (day !== null && "gap" in day ? [{ record, reason: GAPS[day.gap] }] : [])),
  };
}

const OUTCOME_TEXT: Record<Outcome, string> = {
  signed: "Signed", notWon: "Not won", open: "Not signed yet",
  signedBefore: "It was signed before the valuation was approved", noDay: "Its listing has no day of the agreement",
};

function valuedIn(homes: readonly ValuedHome[], period: Period, today: string): ValuedHomes {
  const inPeriod = homes.filter(({ on }) => isIn(period, on));
  const isCounted = ({ outcome }: ValuedHome): boolean => outcome !== "signedBefore" && outcome !== "noDay";
  const counted = inPeriod.filter(isCounted);
  const of = (outcome: Outcome) => counted.filter((home) => home.outcome === outcome).length;
  const lastOld = daysBefore(today, SIGNED_WITHIN_DAYS);
  const old = counted.filter(({ on }) => on <= lastOld);
  const asCounted = (list: readonly ValuedHome[]): CountedRecord[] =>
    list.map(({ record, on, outcome, signedOn }) => ({ record, on, note: `${OUTCOME_TEXT[outcome]}${signedOn === null ? "" : ` ${formatAsOf(signedOn)}`}` })).sort(lastFirst);
  return {
    counted: asCounted(counted),
    leftOut: inPeriod.filter((home) => !isCounted(home)).map(({ record, outcome }) => ({ record, reason: OUTCOME_TEXT[outcome] })),
    signed: of("signed"), notWon: of("notWon"), open: of("open"),
    within: { homes: old.length, signed: old.filter(({ on, signedOn }) => signedOn !== null && daysApart(on, signedOn) <= SIGNED_WITHIN_DAYS).length, counted: asCounted(old) },
  };
}

type Reading = { value: number; note: string } | { gap: Gap };

function measured(sold: readonly ListingFacts[], read: (facts: ListingFacts) => Reading): Measured {
  const readings = sold.map((facts) => ({ facts, reading: read(facts) }));
  const counted = readings.flatMap(({ facts, reading }): CountedRecord[] => ("value" in reading ? [{ record: facts.record, on: facts.listing.closesOn, ...reading }] : [])).sort(lastFirst);
  const values = counted.flatMap(({ value }) => (value === undefined ? [] : [value]));
  const isEnough = values.length >= MIN_SAMPLE;
  return {
    counted, median: isEnough ? median(values) : null, average: isEnough ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
    leftOut: readings.flatMap(({ facts, reading }) => ("gap" in reading ? [{ record: facts.record, reason: GAPS[reading.gap] }] : [])),
  };
}

const isOutOfOrder = (from: string | null, to: string | null): boolean => from !== null && to !== null && to < from;

function daysFrom(from: string | null, to: string | null, missing: Gap, words: string): Reading {
  if (from === null) return { gap: "listedDay" };
  if (to === null) return { gap: missing };
  return isOutOfOrder(from, to) ? { gap: "dayOrder" } : { value: daysApart(from, to), note: `Listed ${formatAsOf(from)}, ${words} ${formatAsOf(to)}` };
}

interface Price {
  price: number;
  from: string;
}

/** What it was first listed for. The history counts only when it reaches back to the day it went on the market: a later one starts with a later price. */
export function originalPriceOf({ originalPrice, priceHistory = [], listedOn }: Pick<Listing, "originalPrice" | "priceHistory" | "listedOn">): Price | null {
  if (originalPrice !== undefined) return { price: originalPrice, from: "entered" };
  const [first] = listedOn === null ? [] : pricesSince(priceHistory, listedOn);
  return first === undefined || first.on === null || listedOn === null || first.on > listedOn ? null : { price: first.price, from: "from its price history" };
}

/** What it sold for. An owner's deal is never read: agents do not see it, and what is worked out here can be on their screen. */
function soldPriceOf({ listing, sale }: Pick<ListingFacts, "listing" | "sale">): Price | null {
  if (listing.soldPrice !== undefined) return { price: listing.soldPrice, from: "entered" };
  return sale === null ? null : { price: sale.price, from: `from ${sale.source === "" ? "your files" : sale.source}, imported ${formatAsOf(sale.importedOn)}` };
}

const dollars = (value: number): string => `$${Math.round(value).toLocaleString("en-US")}`;

function keptOf(facts: ListingFacts): Reading {
  const [original, sold] = [originalPriceOf(facts.listing), soldPriceOf(facts)];
  if (sold === null) return { gap: "soldPrice" };
  if (original === null) return { gap: "originalPrice" };
  return { value: (sold.price / original.price) * 100, note: `First listed for ${dollars(original.price)} (${original.from}), sold for ${dollars(sold.price)} (${sold.from})` };
}

export function resultsIn({ listings, valuations, homes, today }: ResultsBook, period: Period): PeriodResults {
  const sold = listings.filter(({ listing }) => isDayIn(period, closedDay(listing, today)));
  return {
    approved: { counted: valuations.filter(({ on }) => isIn(period, on)).map(({ record, on, valuation }) => ({ record, on, ...(valuation.firstApprovedOn === undefined && { note: "The first approval on record" }) })).sort(lastFirst), leftOut: [] },
    valued: valuedIn(homes, period, today),
    won: listingsIn(listings, period, (listing) => signedDay(listing, today)),
    sold: listingsIn(listings, period, (listing) => closedDay(listing, today)),
    ended: listingsIn(listings, period, (listing) => endedDay(listing, today), ({ endedAs }) => (endedAs === undefined ? "" : LISTING_ENDINGS[endedAs])),
    toContract: measured(sold, ({ listing: { listedOn, contractOn, closesOn } }) => (isOutOfOrder(contractOn, closesOn) ? { gap: "dayOrder" } : daysFrom(listedOn, contractOn, "contractDay", "under contract"))),
    toClosing: measured(sold, ({ listing }) => daysFrom(listing.listedOn, listing.closesOn, "closedDay", "closed")),
    priceKept: measured(sold, keptOf),
  };
}

/** Sold among the listings that finished. `isRecorded` is false for a period that starts before endings were kept, and then there is no share. */
export function soldShare({ sold, ended }: Pick<PeriodResults, "sold" | "ended">, period: Pick<Period, "from">): { finished: number; percent: number | null; isRecorded: boolean } {
  const finished = sold.counted.length + ended.counted.length;
  const isRecorded = period.from >= ENDINGS_SINCE;
  return { finished, percent: isRecorded ? shareOf(sold.counted.length, finished) : null, isRecorded };
}

// ---------------------------------------------------------------------------
// What has to be filled in
// ---------------------------------------------------------------------------

export interface ToFill {
  record: ResultRecord;
  stage: ListingStage;
  gaps: string[];
  /** It is in no period at all until then. */
  isUncounted: boolean;
}

function gapsOf(facts: ListingFacts, today: string): { gaps: Gap[]; isUncounted: boolean } {
  const { listing } = facts;
  const { stage, listedOn, contractOn, closesOn } = listing;
  const isSold = isSoldListing(listing);
  const days = [signedDay(listing, today), closedDay(listing, today), endedDay(listing, today)];
  const missing = days.flatMap((day) => (day !== null && "gap" in day ? [day.gap] : []));
  const other: (Gap | false)[] = [
    (stage === "active" || stage === "under_contract" || isSold) && listedOn === null && "listedDay",
    (stage === "under_contract" || isSold) && contractOn === null && "contractDay",
    isSold && (isOutOfOrder(listedOn, contractOn) || isOutOfOrder(listedOn, closesOn) || isOutOfOrder(contractOn, closesOn)) && "dayOrder",
    isSold && soldPriceOf(facts) === null && "soldPrice",
    isSold && originalPriceOf(listing) === null && "originalPrice",
  ];
  // One of its days is enough to be counted, though not in every figure.
  const isUncounted = missing.length > 0 && !days.some((day) => day !== null && "on" in day);
  return { gaps: [...missing, ...other.filter((gap): gap is Gap => gap !== false)], isUncounted };
}

/** First the listings that are in no period, then those that miss only some figures; in each the one changed last first. */
export function datesToFill({ listings, today }: ResultsBook): ToFill[] {
  return listings
    .flatMap((facts) => {
      const { gaps, isUncounted } = gapsOf(facts, today);
      return gaps.length === 0 ? [] : [{ record: facts.record, stage: facts.listing.stage, gaps: gaps.map((gap) => GAPS[gap]), isUncounted, updatedAt: facts.listing.updatedAt }];
    })
    .sort((a, b) => Number(b.isUncounted) - Number(a.isUncounted) || b.updatedAt.localeCompare(a.updatedAt))
    .map(({ updatedAt: _updatedAt, ...item }) => item);
}

// ---------------------------------------------------------------------------
// The commission in the pipeline
// ---------------------------------------------------------------------------

const PIPELINE_STAGES = ["signed", "active", "under_contract"] as const satisfies readonly ListingStage[];

export interface StageCommission extends Figure {
  stage: ListingStage;
  label: string;
  /** Dollars. Null when no listing of the stage has both a price and a rate. */
  total: number | null;
}

function commissionOf({ listing, record }: ListingFacts, valuations: readonly Valuation[]): CountedRecord | LeftOutRecord {
  const { listPrice, costs } = listing;
  const valued = valuationForListing(valuations, listing)?.content.costs.commissionPercent ?? null;
  const percent = costs.commissionPercent ?? valued;
  const missing = [...(listPrice === null ? ["No list price"] : []), ...(percent === null ? ["No commission rate"] : [])];
  if (listPrice === null || percent === null) return { record, reason: missing.join(". ") };
  const from = costs.commissionPercent === null ? "from its valuation" : valued !== null && valued !== percent ? `from the listing; its valuation says ${valued}%` : "from the listing";
  return { record, on: null, value: commissionAt(listPrice, percent), note: `${percent}% of ${dollars(listPrice)}, ${from}` };
}

/** Signed listings that have not closed, at list price and the rate in the listing or else in its valuation. Never a usual rate, and no odds of closing. */
export function pipelineCommission({ listings }: ResultsBook, valuations: readonly Valuation[]): StageCommission[] {
  const ofProperty = valuationsByProperty(valuations);
  return PIPELINE_STAGES.map((stage) => {
    const all = listings.filter(({ listing }) => listing.stage === stage).map((facts) => commissionOf(facts, ofProperty.get(facts.listing.propertyId) ?? []));
    const counted = all.flatMap((one) => ("reason" in one ? [] : [one]));
    return { stage, label: LISTING_STAGES[stage], counted, leftOut: all.flatMap((one) => ("reason" in one ? [one] : [])), total: counted.length === 0 ? null : counted.reduce((sum, { value = 0 }) => sum + value, 0) };
  });
}

// ---------------------------------------------------------------------------
// Among the sales in the imported files
// ---------------------------------------------------------------------------

export interface OwnInArea extends Figure {
  /** As the files name it. */
  area: string;
  /** Every sale of the period in the files. */
  sales: number;
  from: string;
  to: string;
  sources: string[];
}

export interface OwnAmongSales {
  areas: OwnInArea[];
  /** The agency's own closings of the period that no file has. */
  missing: CountedRecord[];
}

/** Counts only: the files do not say who listed a home, nor whether they hold every sale. */
export function ownAmongSales({ listings, sales, today }: ResultsBook, period: Period): OwnAmongSales {
  const own = new Map(listings.flatMap(({ sale, record, listing }) => (sale === null ? [] : [[sale.id, { record, closesOn: listing.closesOn }] as const])));
  const inPeriod = sales.filter(({ soldOn }) => soldOn !== null && soldOn <= today && isIn(period, soldOn));
  const byArea = groupBy(inPeriod, ({ area }) => [areaKey(area)]);
  return {
    areas: areasOf(inPeriod).map((area) => {
      const all = byArea.get(areaKey(area)) ?? [];
      const days = all.map(({ soldOn }) => soldOn ?? "").sort();
      return {
        area, sales: all.length, from: days[0], to: days[days.length - 1], sources: Array.from(new Set(all.map(({ source }) => source).filter((source) => source !== ""))), leftOut: [],
        counted: all.flatMap((sale): CountedRecord[] => {
          const match = own.get(sale.id);
          return match === undefined ? [] : [{ record: match.record, on: match.closesOn, note: `In ${sale.source === "" ? "your files" : sale.source}, sold ${formatAsOf(sale.soldOn)}` }];
        }),
      };
    }),
    missing: listings.flatMap(({ listing, record, sale }) => (sale === null && isDayIn(period, closedDay(listing, today)) ? [{ record, on: listing.closesOn }] : [])),
  };
}
