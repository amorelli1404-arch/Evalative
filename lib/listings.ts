/**
 * lib/listings.ts
 *
 * An agency's listings: which property, for which client, who the agent is,
 * where it stands, its list price, dates and notes, and what the listing
 * presentation needs: three prices to compare, the costs of the sale and any
 * comparables the agent typed in. Everything here is entered by the agent.
 *
 * Properties and clients are linked by id. A link whose other end is gone
 * reads as missing; it never breaks the listing.
 *
 * Stored data is external data: every field is checked on the way in, and a
 * damaged listing is left out without costing the rest.
 */

import { parseActivity, parseSellerUpdates, type BuyerActivity, type SellerUpdate } from "./buyerActivity";
import { localDay } from "./followUps";
import { MAX_KEPT } from "./keptLimit";
import { EMPTY_COSTS, MAX_COMMISSION_PERCENT, MAX_COST, type NetSheetCosts } from "./netSheet";
import { parsePriceHistory, withPrice, type PricePoint } from "./priceHistory";
import { amount, asRecord, asText, isDay, oneOf, price, tidy } from "./readParts";

export { amount, asRecord, asText, isDay, price, tidy } from "./readParts";

export const MAX_LISTINGS = MAX_KEPT;
export const MAX_AGENT_LENGTH = 80;
export const MAX_LISTING_NOTES_LENGTH = 2000;
export const MAX_NEXT_TASK_LENGTH = 140;
export const MAX_COMPARABLES = 10;
export const MAX_COMPARABLE_ADDRESS_LENGTH = 100;

/** The pipeline, in order. */
export const LISTING_STAGES = {
  lead: "Lead",
  appointment: "Appointment",
  signed: "Signed",
  active: "Active",
  under_contract: "Under contract",
  closed: "Closed",
} as const;
export type ListingStage = keyof typeof LISTING_STAGES;
export const LISTING_STAGE_KEYS = Object.keys(LISTING_STAGES) as ListingStage[];
/** Which stage the pipeline shows. */
export type StageFilter = ListingStage | "all";

/** The three prices of a pricing strategy. The names say how they sit against each other, not how well they would do. */
export const PRICE_OPTIONS = { low: "Lower price", middle: "Middle price", high: "Higher price" } as const;
export type PriceOption = keyof typeof PRICE_OPTIONS;
export const PRICE_OPTION_KEYS = Object.keys(PRICE_OPTIONS) as PriceOption[];

export const LISTING_DATES = { appointmentOn: "Appointment", signedOn: "Agreement signed", listedOn: "On the market since", contractOn: "Under contract since", closesOn: "Closing" } as const;
export type ListingDate = keyof typeof LISTING_DATES;
export const LISTING_DATE_KEYS = Object.keys(LISTING_DATES) as ListingDate[];

/** How a listing ended when the home did not sell with the agency. Its stage is Closed, without a closing day. */
export const LISTING_ENDINGS = { lost: "Not won", withdrawn: "Withdrawn", expired: "Expired", cancelled: "Cancelled" } as const;
export type ListingEnding = keyof typeof LISTING_ENDINGS;
export const LISTING_ENDING_KEYS = Object.keys(LISTING_ENDINGS) as ListingEnding[];

/** Where the home is on the map: looked up, or pointed at by the agent. Never guessed. */
export interface MapPlace {
  latitude: number;
  longitude: number;
}

/** A comparable the agent typed in, for example from the MLS. */
export interface EnteredComparable {
  id: string;
  address: string;
  price: number;
  /** Null when the agent left it blank. */
  sqft: number | null;
  /** Whether the price is what it sold for or what it asks. */
  kind: "sold" | "asking";
  daysOnMarket: number | null;
}

/** What the user can write about a listing. */
export interface ListingDetails extends Record<ListingDate, string | null> {
  propertyId: string;
  clientId: string | null;
  agent: string;
  stage: ListingStage;
  listPrice: number | null;
  /** What the agent does next for it; empty when nothing is planned. */
  nextTask: string;
  /** YYYY-MM-DD, or null without a day. Never set without a task. */
  nextTaskOn: string | null;
  /** For the agency only: never printed. */
  notes: string;
}

export interface Listing extends ListingDetails {
  id: string;
  prices: Record<PriceOption, number | null>;
  costs: NetSheetCosts;
  comparables: EnteredComparable[];
  /** The local typical days on market as the agent knows it, for a property without a looked-up figure. */
  typicalDaysEntered: number | null;
  /** The listing presentation: not started, being prepared, or marked ready by the agent. */
  presentation: "none" | "draft" | "ready";
  /** The day it was started, YYYY-MM-DD; null when it was not, or before the day was kept. */
  presentationOn: string | null;
  /** What it asked and since when; absent while no price was kept (lib/priceHistory.ts). */
  priceHistory?: PricePoint[];
  /** What the home was first listed for, where the agent entered it because the history starts later. */
  originalPrice?: number;
  /** What it sold for. Only on a closed listing that sold. */
  soldPrice?: number;
  /** It ended without a sale, how and on which day. The day is left out when it is not known. */
  endedAs?: ListingEnding;
  endedOn?: string;
  /** Inquiries, showings and offers (lib/buyerActivity.ts); absent while none is recorded. */
  activity?: BuyerActivity[];
  /** The last day the agent confirmed that the week before it brought no inquiry, showing or offer. */
  quietOn?: string;
  /** The updates prepared for the seller. */
  sellerUpdates?: SellerUpdate[];
  /** Pointed at on the map by the agent. */
  place?: MapPlace;
  addedAt: string;
  updatedAt: string;
}

export const NO_PRICES: Record<PriceOption, number | null> = { low: null, middle: null, high: null };
export const EMPTY_LISTING: ListingDetails = {
  propertyId: "", clientId: null, agent: "", stage: "lead", listPrice: null, nextTask: "", nextTaskOn: null, notes: "",
  appointmentOn: null, signedOn: null, listedOn: null, contractOn: null, closesOn: null,
};

/** A year typed with two digits is stored as 0026: a real day, and never the one that was meant. */
const FIRST_DAY = "1990-01-01";
const LAST_DAY = "2100-12-31";
const MS_PER_DAY = 86_400_000;
const MAX_SQFT = 1_000_000;
const MAX_DAYS = 10_000;

const hasKey = <T extends object>(options: T, value: unknown): value is keyof T => typeof value === "string" && Object.prototype.hasOwnProperty.call(options, value);

/** Digits with their thousands grouped or not. "5,5" is neither, and must not be read as 55. */
const AMOUNT = /^(\d{1,3}([,\s]\d{3})+|\d+)?(\.\d*)?$/;

/**
 * A typed amount: "$450,000" is 450000, blank is null, anything else is undefined (cannot be read).
 * Only the field's own sign is accepted: "2%" in a field for dollars is not two dollars.
 */
export function readAmount(text: string, sign: "$" | "%" | null): number | null | undefined {
  const typed = text.trim();
  const clean = sign === "$" ? typed.replace(/^\$\s*/, "") : sign === "%" ? typed.replace(/\s*%$/, "") : typed;
  if (clean === "") return null;
  return AMOUNT.test(clean) && /\d/.test(clean) ? Number(clean.replace(/[,\s]/g, "")) : undefined;
}

function tidyDetails(details: ListingDetails): ListingDetails {
  const day = (key: ListingDate) => (isDay(details[key]) ? details[key] : null);
  const nextTask = tidy(details.nextTask, MAX_NEXT_TASK_LENGTH);
  return {
    propertyId: details.propertyId,
    clientId: details.clientId,
    agent: tidy(details.agent, MAX_AGENT_LENGTH),
    stage: details.stage,
    listPrice: price(details.listPrice),
    nextTask,
    nextTaskOn: nextTask !== "" && isDay(details.nextTaskOn) ? details.nextTaskOn : null,
    notes: details.notes.trim().slice(0, MAX_LISTING_NOTES_LENGTH),
    appointmentOn: day("appointmentOn"),
    signedOn: day("signedOn"),
    listedOn: day("listedOn"),
    contractOn: day("contractOn"),
    closesOn: day("closesOn"),
  };
}

export type ListingErrors = Partial<Record<"propertyId" | "listPrice" | "nextTaskOn" | "list" | ListingDate, string>>;

/** One message per field that cannot be saved. `id` is the listing being changed, or null for a new one. */
export function listingErrors(list: readonly Listing[], details: ListingDetails, id: string | null, today: string): ListingErrors {
  const errors: ListingErrors = {};
  if (details.propertyId === "") errors.propertyId = "Choose the property.";
  // A sold home can be listed again; two open listings for it would be counted twice.
  else if (details.stage !== "closed" && list.some((listing) => listing.id !== id && listing.stage !== "closed" && listing.propertyId === details.propertyId)) errors.propertyId = "This property already has an open listing.";
  if (details.listPrice !== null && price(details.listPrice) === null) errors.listPrice = "Enter a list price in dollars.";
  const dates = details.nextTask.trim() === "" ? LISTING_DATE_KEYS : ([...LISTING_DATE_KEYS, "nextTaskOn"] as const);
  dates.forEach((key) => {
    const day = details[key];
    if (day !== null && (!isDay(day) || day < FIRST_DAY || day > LAST_DAY)) errors[key] = "Check this date. The year needs four digits.";
  });
  if (errors.listedOn === undefined && details.stage === "active" && details.listedOn !== null && details.listedOn > today) errors.listedOn = "An active listing cannot start in the future.";
  if (id === null && list.length >= MAX_LISTINGS) errors.list = `You can keep up to ${MAX_LISTINGS.toLocaleString("en-US")} listings. Remove one to add another.`;
  return errors;
}

/** The list with a listing added. Call listingErrors first. */
export function addListing(list: readonly Listing[], details: ListingDetails, id: string, now: Date): Listing[] {
  const at = now.toISOString();
  const tidied = tidyDetails(details);
  const priceHistory = withPrice([], null, tidied.listPrice, localDay(now));
  return [...list, { ...tidied, id, ...(priceHistory.length > 0 && { priceHistory }), prices: NO_PRICES, costs: EMPTY_COSTS, comparables: [], typicalDaysEntered: null, presentation: "none", presentationOn: null, addedAt: at, updatedAt: at }];
}

type ListingChange = Partial<Omit<Listing, "id" | "addedAt" | "updatedAt" | "priceHistory">>;

/** Every way to change a list price comes through here, so this is where it is remembered. Another property starts afresh. */
function historyAfter(listing: Listing, change: ListingChange, today: string): PricePoint[] {
  const next = change.listPrice === undefined ? listing.listPrice : price(change.listPrice);
  const isMoved = change.propertyId !== undefined && change.propertyId !== listing.propertyId;
  return isMoved ? withPrice([], null, next, today) : withPrice(listing.priceHistory ?? [], listing.listPrice, next, today);
}

/** A contract that fell through is no contract, also when it was closed already: the next one starts on its own day. */
const contractAfter = (listing: Listing, change: ListingChange): Pick<ListingChange, "contractOn"> =>
  (listing.stage === "under_contract" || listing.stage === "closed") && change.stage !== undefined && change.stage !== "under_contract" && change.stage !== "closed" ? { contractOn: null } : {};

/** The list with one listing changed. Everything is checked again on the way in. */
export function updateListing(list: readonly Listing[], id: string, change: ListingChange, now: Date): Listing[] {
  return list.map((listing) => (listing.id === id ? parseListing({ ...listing, ...change, ...contractAfter(listing, change), priceHistory: historyAfter(listing, change, localDay(now)), updatedAt: now.toISOString() }) ?? listing : listing));
}

/** The costs and comparables that belong to one property, by name. */
export const costAndCompFigures = (costs: NetSheetCosts, comparableCount: number): string[] => [
  ...(costs.mortgagePayoff !== null ? ["mortgage payoff"] : []),
  ...(costs.closingCosts !== null ? ["closing costs"] : []),
  ...(costs.otherCosts !== null ? ["other costs"] : []),
  ...(comparableCount > 0 ? [comparableCount === 1 ? "1 comparable" : `${comparableCount} comparables`] : []),
];

/** What was entered for the listing's property, by name. The commission is agreed with the client, so it is not one of them. */
export function propertyFigures({ prices, costs, comparables, typicalDaysEntered, presentation, originalPrice, soldPrice, activity = [], sellerUpdates = [], place }: Listing): string[] {
  return [
    ...(PRICE_OPTION_KEYS.some((key) => prices[key] !== null) ? ["strategy prices"] : []),
    ...costAndCompFigures(costs, comparables.length),
    ...(typicalDaysEntered !== null ? ["typical days on market"] : []),
    ...(presentation !== "none" ? ["presentation status"] : []),
    ...(originalPrice !== undefined ? ["original list price"] : []),
    ...(soldPrice !== undefined ? ["sold price"] : []),
    ...(activity.length > 0 ? ["inquiries, showings and offers"] : []),
    ...(sellerUpdates.length > 0 ? ["seller updates"] : []),
    ...(place !== undefined ? ["place on the map"] : []),
  ];
}

/** The change that takes all of those away, for a listing that moves to another property. */
export const withoutPropertyFigures = ({ costs }: Pick<Listing, "costs">): ListingChange =>
  ({ prices: NO_PRICES, costs: { ...EMPTY_COSTS, commissionPercent: costs.commissionPercent }, comparables: [], typicalDaysEntered: null, presentation: "none", presentationOn: null, originalPrice: undefined, soldPrice: undefined, activity: undefined, quietOn: undefined, sellerUpdates: undefined, place: undefined });

export const removeListing = (list: readonly Listing[], id: string): Listing[] => list.filter((listing) => listing.id !== id);

// ---------------------------------------------------------------------------
// Reading the pipeline
// ---------------------------------------------------------------------------

/** A lead or an appointment: the client has not signed yet. */
export const isBeforeSigning = ({ stage }: Pick<Listing, "stage">): boolean => stage === "lead" || stage === "appointment";
export const isOpenListing = (listing: Pick<Listing, "stage">): boolean => listing.stage !== "closed";
/** Closed because it sold. A closed listing from before endings were kept counts as one: that is what Closed meant. */
export const isSoldListing = ({ stage, endedAs }: Pick<Listing, "stage" | "endedAs">): boolean => stage === "closed" && endedAs === undefined;
export const isEndedUnsold = ({ stage, endedAs }: Pick<Listing, "stage" | "endedAs">): boolean => stage === "closed" && endedAs !== undefined;
/** The stage in words, with how an unsold one ended. */
export const stageText = ({ stage, endedAs }: Pick<Listing, "stage" | "endedAs">): string => (stage === "closed" && endedAs !== undefined ? `Ended without a sale: ${LISTING_ENDINGS[endedAs].toLowerCase()}` : LISTING_STAGES[stage]);
export const listingsOfClient = (list: readonly Listing[], clientId: string): Listing[] => list.filter((listing) => listing.clientId === clientId);
export const listingOfProperty = (list: readonly Listing[], propertyId: string | null): Listing | null => (propertyId === null ? null : list.find((listing) => listing.propertyId === propertyId && isOpenListing(listing)) ?? null);

export interface StageSummary {
  stage: ListingStage;
  label: string;
  count: number;
  /** Of those, the ones that ended without a sale. They are in no total. */
  endedCount: number;
  /** Sum of the list prices that are entered; null when none is. */
  totalValue: number | null;
  /** Listings the total is made of. */
  pricedCount: number;
}

/** Count and total list price per stage, every stage in order, empty ones too. Closed adds up only what sold. */
export function pipeline(list: readonly Listing[]): StageSummary[] {
  return LISTING_STAGE_KEYS.map((stage) => {
    const listings = list.filter((listing) => listing.stage === stage);
    const counted = listings.filter((listing) => !isEndedUnsold(listing));
    const prices = counted.flatMap((listing) => (listing.listPrice === null ? [] : [listing.listPrice]));
    return { stage, label: LISTING_STAGES[stage], count: listings.length, endedCount: listings.length - counted.length, pricedCount: prices.length, totalValue: prices.length > 0 ? prices.reduce((sum, value) => sum + value, 0) : null };
  });
}

/** In pipeline order, and within a stage the one changed last first. */
export function sortListings(list: readonly Listing[]): Listing[] {
  const place = (listing: Listing) => LISTING_STAGE_KEYS.indexOf(listing.stage);
  return [...list].sort((a, b) => place(a) - place(b) || b.updatedAt.localeCompare(a.updatedAt));
}

/** Where the local typical figure came from. */
export interface TypicalDays {
  days: number;
  /** For example "median of 5 comparable listings". */
  basis: string;
  kind: "lookup" | "entered" | "records" | "sample";
  /** The newest file behind it, for telling whether it rests on something new. */
  version?: string;
}

export type PriceReview =
  | { status: "not_active" }
  | { status: "missing"; days: number | null; typical: TypicalDays | null; missing: string }
  | { status: "ok"; days: number; typical: TypicalDays }
  /** One review, whichever of the two it is for. `typical` is null when no local figure is known. */
  | { status: "review"; days: number; typical: TypicalDays | null; isPastTypical: boolean; isStale: boolean };

/** Whole days since the listing went on the market. Null without a start date, or with one still to come. */
export function daysOnMarket(listing: Pick<Listing, "listedOn">, today: string): number | null {
  if (listing.listedOn === null || listing.listedOn > today) return null;
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${listing.listedOn}T00:00:00Z`)) / MS_PER_DAY);
}

/**
 * Marks an active listing once its days on market pass the local typical
 * figure, or reach the day the agency set (lib/opportunitySettings.ts). A
 * figure that is missing is said, not guessed.
 */
export function priceReview(listing: Pick<Listing, "stage" | "listedOn">, typical: TypicalDays | null, today: string, staleAfterDays: number): PriceReview {
  if (listing.stage !== "active") return { status: "not_active" };
  const days = daysOnMarket(listing, today);
  if (days === null) return { status: "missing", days, typical, missing: "Enter the date it went on the market." };
  const isPastTypical = typical !== null && days > typical.days;
  const isStale = days >= staleAfterDays;
  if (isPastTypical || isStale) return { status: "review", days, typical, isPastTypical, isStale };
  if (typical === null) return { status: "missing", days, typical, missing: "No typical days on market for this area yet. Import sold homes under Market, or enter the figure from your MLS." };
  return { status: "ok", days, typical };
}

// ---------------------------------------------------------------------------
// Stored listings
// ---------------------------------------------------------------------------

export function parsePlace(raw: unknown): MapPlace | undefined {
  const r = asRecord(raw);
  const [latitude, longitude] = [amount(r.latitude, 90, -90), amount(r.longitude, 180, -180)];
  return latitude === null || longitude === null ? undefined : { latitude, longitude };
}

/** What only some listings have. How it ended or what it sold for belongs to a closed one, and never both. */
function parseExtras(r: Record<string, unknown>): Partial<Listing> {
  const endedAs = r.stage === "closed" ? oneOf(LISTING_ENDING_KEYS, r.endedAs) : null;
  const soldPrice = r.stage === "closed" && endedAs === null ? price(r.soldPrice) : null;
  const [originalPrice, activity, sellerUpdates, place] = [price(r.originalPrice), parseActivity(r.activity), parseSellerUpdates(r.sellerUpdates), parsePlace(r.place)];
  return {
    ...(originalPrice !== null && { originalPrice }),
    ...(soldPrice !== null && { soldPrice }),
    ...(endedAs !== null && { endedAs, ...(isDay(r.endedOn) && { endedOn: r.endedOn }) }),
    ...(activity.length > 0 && { activity }),
    ...(isDay(r.quietOn) && { quietOn: r.quietOn }),
    ...(sellerUpdates.length > 0 && { sellerUpdates }),
    ...(place !== undefined && { place }),
  };
}

function parseComparable(raw: unknown): EnteredComparable | null {
  const r = asRecord(raw);
  const address = tidy(asText(r.address), MAX_COMPARABLE_ADDRESS_LENGTH);
  const value = price(r.price);
  if (typeof r.id !== "string" || r.id === "" || address === "" || value === null) return null;
  return { id: r.id, address, price: value, sqft: amount(r.sqft, MAX_SQFT, 1), kind: r.kind === "sold" ? "sold" : "asking", daysOnMarket: amount(r.daysOnMarket, MAX_DAYS) };
}

export function parseListing(raw: unknown): Listing | null {
  const r = asRecord(raw);
  if (typeof r.id !== "string" || r.id === "" || typeof r.propertyId !== "string" || r.propertyId === "") return null;
  const day = (key: ListingDate | "presentationOn") => (isDay(r[key]) ? (r[key] as string) : null);
  const time = (value: unknown) => (typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : new Date(0).toISOString());
  const prices = asRecord(r.prices);
  const costs = asRecord(r.costs);
  const priceHistory = parsePriceHistory(r.priceHistory, isDay, price);
  return {
    ...tidyDetails({
      propertyId: r.propertyId,
      clientId: typeof r.clientId === "string" && r.clientId !== "" ? r.clientId : null,
      agent: asText(r.agent),
      stage: hasKey(LISTING_STAGES, r.stage) ? r.stage : "lead",
      listPrice: price(r.listPrice),
      // Listings saved before there were tasks have none.
      nextTask: asText(r.nextTask),
      nextTaskOn: isDay(r.nextTaskOn) ? r.nextTaskOn : null,
      notes: asText(r.notes),
      appointmentOn: day("appointmentOn"),
      signedOn: day("signedOn"),
      listedOn: day("listedOn"),
      contractOn: day("contractOn"),
      closesOn: day("closesOn"),
    }),
    id: r.id,
    prices: { low: price(prices.low), middle: price(prices.middle), high: price(prices.high) },
    costs: {
      mortgagePayoff: amount(costs.mortgagePayoff, MAX_COST),
      commissionPercent: amount(costs.commissionPercent, MAX_COMMISSION_PERCENT),
      closingCosts: amount(costs.closingCosts, MAX_COST),
      otherCosts: amount(costs.otherCosts, MAX_COST),
    },
    comparables: Array.isArray(r.comparables) ? r.comparables.map(parseComparable).filter((item): item is EnteredComparable => item !== null).slice(0, MAX_COMPARABLES) : [],
    typicalDaysEntered: amount(r.typicalDaysEntered, MAX_DAYS),
    presentation: r.presentation === "draft" || r.presentation === "ready" ? r.presentation : "none",
    presentationOn: day("presentationOn"),
    ...(priceHistory.length > 0 && { priceHistory }),
    ...parseExtras(r),
    addedAt: time(r.addedAt),
    updatedAt: time(r.updatedAt),
  };
}

export function parseListings(raw: string | null): Listing[] {
  try {
    const stored: unknown = JSON.parse(raw ?? "null");
    if (!Array.isArray(stored)) return [];
    const seen = new Set<string>();
    return stored
      .map(parseListing)
      .filter((listing): listing is Listing => listing !== null && !seen.has(listing.id) && Boolean(seen.add(listing.id)))
      .slice(0, MAX_KEPT);
  } catch {
    return [];
  }
}
