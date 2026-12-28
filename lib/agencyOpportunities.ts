/**
 * lib/agencyOpportunities.ts
 *
 * What the agency could act on, by five rules anybody can check, from its own
 * records and the files it imported. Nothing is looked up and nothing is
 * predicted: an opportunity never says that an owner wants to sell.
 *
 *   price      an active listing of its own has been on the market longer than
 *              the local median: review the price
 *   valuation  a lead or an appointment has no valuation: prepare one
 *   refresh    the valuation of an open listing is older than 90 days: refresh it
 *   ended      a listing in an imported file expired, was withdrawn or was
 *              cancelled in the last 12 months: review it
 *   past       homes near a past client's property sold, by the newest file
 *              with sales there: offer an updated valuation
 *
 * The order is that of the rules above, and within a rule the one that has
 * waited longest first. There are no scores.
 *
 * A home that an imported file has for sale or under contract may be another
 * broker's listing. It is left out of every rule but the first, which is about
 * the agency's own. So is a lead whose property is not on file: nothing can
 * tell whether a broker has it.
 *
 * What a dismissal remembers (`evidenceKey`) is made of what was recorded or
 * imported, never of today's date: time passing is no new evidence.
 */

import { formatChartValue } from "./chartScale";
import { clientOfProperty, type Client } from "./clients";
import { localDay } from "./followUps";
import { isBeforeSigning, isOpenListing, priceReview, type Listing, type TypicalDays } from "./listings";
import { OFF_STATUSES, areasOf, areasOfProperty, daysBefore, areaKey, homeKey, importsOf, mayBeHome, mayBeListed, monthsBefore, type MarketImport, type MarketRecord, type PropertyAddress } from "./marketRecords";
import type { Assignee, OpportunityDecision } from "./opportunityDecisions";
import { valuationForListing, valuationToOpen, type PresentedValuation } from "./presentedValuation";
import type { PropertyRecord } from "./propertyRecords";
import { formatAsOf } from "./sourceMeta";
import type { Valuation } from "./valuations";

export const REFRESH_AFTER_DAYS = 90;
/** Sales and ended listings from longer ago say little about now. */
const RECENT_MONTHS = 12;

export const OPPORTUNITY_RULES = {
  price: { label: "Review the price", rule: "Your active listing has been on the market longer than the local median." },
  valuation: { label: "Prepare a valuation", rule: "A lead or an appointment has no valuation yet." },
  refresh: { label: "Refresh the valuation", rule: `The valuation of an open listing is more than ${REFRESH_AFTER_DAYS} days old.` },
  ended: { label: "Review an ended listing", rule: `A listing in your imported files expired, was withdrawn or was cancelled in the last ${RECENT_MONTHS} months.` },
  past: { label: "Offer an updated valuation", rule: "Homes near a past client's property sold, according to the newest file you imported with sales there." },
} as const;
export type OpportunityKind = keyof typeof OPPORTUNITY_RULES;
export const OPPORTUNITY_KINDS = Object.keys(OPPORTUNITY_RULES) as OpportunityKind[];

/** What its button opens. */
export type OpportunityTarget =
  | { kind: "listing"; id: string }
  | { kind: "valuation"; id: string }
  | { kind: "newValuation"; propertyId: string | null; clientId: string | null }
  | { kind: "market"; area: string };

export interface Opportunity {
  id: string;
  kind: OpportunityKind;
  property: string;
  /** The client it is about; null where there is none, or none is known. */
  client: string | null;
  reason: string;
  /** The figures behind the reason. */
  evidence: string;
  /** Where the evidence comes from, and the day it is from. */
  source: string;
  asOf: string;
  nextStep: string;
  target: OpportunityTarget;
  /** The day it has waited since. */
  since: string;
  /** Changes when the evidence does, so a dismissal of older evidence no longer counts. */
  evidenceKey: string;
}

export interface OpportunityInput {
  listings: readonly Listing[];
  clients: readonly Client[];
  valuations: readonly Valuation[];
  marketRecords: readonly MarketRecord[];
  recordOf: (propertyId: string | null) => PropertyRecord | null;
  typicalOf: (listing: Listing) => TypicalDays | null;
  /** YYYY-MM-DD */
  today: string;
}

export interface OpportunityList {
  items: Opportunity[];
  /** Homes left out because an imported file has them for sale or under contract. */
  forSaleElsewhere: string[];
  /** How many leads and appointments have no property on file, so they could not be checked. */
  uncheckedCount: number;
}

const dayText = (day: string): string => formatAsOf(day) ?? day;
const daysText = (days: number): string => `${days.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${days === 1 ? "day" : "days"}`;
const money = (value: number): string => formatChartValue(value, "currency");
const dayOf = (time: string): string => localDay(new Date(time));
const daysAfter = (day: string, days: number): string => daysBefore(day, -Math.ceil(days));
const NO_PROPERTY = "Property not available";

/** The days of a valuation a client is shown: its approval, else its last change. */
const dayOfValuation = ({ status, valuation }: PresentedValuation): string => (status.kind === "draft" ? dayOf(valuation.updatedAt) : status.on);

/** The input with the look-ups every rule needs. */
interface Library extends OpportunityInput {
  titleOf: (listing: Listing) => string;
  clientNameOf: (listing: Listing) => string | null;
  /** An imported file has this home with a broker. */
  isWithBroker: (property: PropertyAddress | null) => boolean;
}

function libraryOf(input: OpportunityInput): Library {
  const listed = input.marketRecords.filter(({ kind }) => kind === "asking" || kind === "held");
  return {
    ...input,
    titleOf: (listing) => input.recordOf(listing.propertyId)?.title ?? NO_PROPERTY,
    clientNameOf: (listing) => input.clients.find(({ id }) => id === listing.clientId)?.name ?? null,
    isWithBroker: (property) => property !== null && listed.some((record) => mayBeListed(property, record)),
  };
}

/** Until the agreement is signed, a home that is for sale may be another broker's listing. */
const isOpenElsewhere = (listing: Listing, { recordOf, isWithBroker }: Library): boolean => isBeforeSigning(listing) && isWithBroker(recordOf(listing.propertyId));
const isUnchecked = (listing: Listing, { recordOf }: Library): boolean => isBeforeSigning(listing) && recordOf(listing.propertyId) === null;
const isLeftOut = (listing: Listing, library: Library): boolean => isUnchecked(listing, library) || isOpenElsewhere(listing, library);

function priceItems(library: Library): Opportunity[] {
  const { listings, typicalOf, today, titleOf, clientNameOf } = library;
  return listings.flatMap((listing): Opportunity[] => {
    const review = priceReview(listing, typicalOf(listing), today);
    if (review.status !== "review" || listing.listedOn === null) return [];
    const { days, typical } = review;
    return [{
      id: `price:${listing.id}`, kind: "price", property: titleOf(listing), client: clientNameOf(listing),
      reason: "Your listing has been on the market longer than is typical nearby.",
      evidence: `${daysText(days)} on market. Local typical: ${daysText(typical.days)} (${typical.basis}).${listing.listPrice === null ? "" : ` List price ${money(listing.listPrice)}.`}`,
      source: typical.kind === "entered" ? "Your listing" : "Your listing and the sales you imported", asOf: today,
      nextStep: "Review the price with your client.", target: { kind: "listing", id: listing.id },
      since: daysAfter(listing.listedOn, typical.days),
      evidenceKey: `${listing.listedOn}|${listing.listPrice}|${typical.version ?? typical.days}`,
    }];
  });
}

function valuationItems(library: Library): Opportunity[] {
  const { listings, valuations, titleOf, clientNameOf } = library;
  return listings.flatMap((listing): Opportunity[] => {
    if (!isBeforeSigning(listing) || valuationForListing(valuations, listing) !== null || isLeftOut(listing, library)) return [];
    const started = valuationToOpen(valuations, listing);
    const stage = listing.stage === "lead" ? "This lead" : "This appointment";
    const meeting = listing.appointmentOn === null ? "" : ` Appointment on ${dayText(listing.appointmentOn)}.`;
    return [{
      id: `valuation:${listing.id}`, kind: "valuation", property: titleOf(listing), client: clientNameOf(listing),
      reason: `${stage} has no ${started === null ? "" : "finished "}valuation.`,
      evidence: `Added ${dayText(dayOf(listing.addedAt))}.${meeting}${started === null ? "" : ` A valuation was started ${dayText(dayOf(started.addedAt))}.`}`,
      source: "Your pipeline", asOf: dayOf(listing.updatedAt),
      nextStep: started === null ? "Prepare a valuation." : "Finish the valuation.",
      target: started === null ? { kind: "newValuation", propertyId: listing.propertyId, clientId: listing.clientId } : { kind: "valuation", id: started.id },
      since: dayOf(listing.addedAt),
      evidenceKey: `${listing.stage}|${listing.appointmentOn}|${started?.id ?? ""}`,
    }];
  });
}

function refreshItems(library: Library): Opportunity[] {
  const { listings, valuations, today, titleOf, clientNameOf } = library;
  return listings.filter(isOpenListing).flatMap((listing): Opportunity[] => {
    const presented = valuationForListing(valuations, listing);
    if (presented === null || isLeftOut(listing, library)) return [];
    const day = dayOfValuation(presented);
    if (day >= daysBefore(today, REFRESH_AFTER_DAYS)) return [];
    return [{
      id: `refresh:${listing.id}`, kind: "refresh", property: titleOf(listing), client: clientNameOf(listing),
      reason: `The valuation is more than ${REFRESH_AFTER_DAYS} days old.`,
      evidence: `${presented.status.kind === "draft" ? "Last changed" : "Approved"} ${dayText(day)}.`,
      source: "Your valuation", asOf: day,
      nextStep: "Check the comparables and refresh the valuation.", target: { kind: "valuation", id: presented.valuation.id },
      since: daysAfter(day, REFRESH_AFTER_DAYS),
      evidenceKey: `${presented.valuation.id}|${day}`,
    }];
  });
}

/** The agency works on this home already, or sold it since its listing ended. */
function isOwnHome(record: MarketRecord, endedOn: string, { listings, recordOf }: Library): boolean {
  return listings.some((listing) => {
    const property = recordOf(listing.propertyId);
    return property !== null && mayBeListed(property, record) && (isOpenListing(listing) || (listing.closesOn ?? dayOf(listing.updatedAt)) >= endedOn);
  });
}

function endedItems(library: Library): Opportunity[] {
  const { marketRecords, isWithBroker, today } = library;
  const oldest = monthsBefore(today, RECENT_MONTHS);
  return marketRecords.flatMap((record): Opportunity[] => {
    if (record.kind !== "off" || record.offStatus === undefined) return [];
    const home = { title: record.address, locality: record.area };
    const endedOn = record.offOn ?? record.importedOn;
    const soldSince = record.offOn ?? oldest;
    const hasSold = marketRecords.some((sale) => sale.kind === "sold" && (sale.soldOn ?? "") >= soldSince && mayBeHome(home, sale));
    if (endedOn < oldest || hasSold || isWithBroker(home) || isOwnHome(record, endedOn, library)) return [];
    const status = OFF_STATUSES[record.offStatus];
    const on = record.offOn === undefined ? ", date not given" : ` ${dayText(record.offOn)}`;
    return [{
      id: `ended:${homeKey(record)}`, kind: "ended", property: `${record.address}, ${record.area}`, client: null,
      reason: "This listing ended without a sale.",
      evidence: `${status}${on}. Last asked ${money(record.price)}.${record.daysOnMarket === null ? "" : ` ${daysText(record.daysOnMarket)} on market.`}`,
      source: record.source, asOf: record.importedOn,
      nextStep: "Check in your MLS that no other broker has it listed, then review it.", target: { kind: "market", area: record.area },
      since: endedOn,
      evidenceKey: `${record.offStatus}|${record.offOn ?? ""}|${record.price}`,
    }];
  });
}

/** The properties of clients the agency has finished with, without the ones it sold for them or is selling now. */
function pastHomes({ clients, listings }: Library): { client: Client; propertyId: string }[] {
  const closedFor = new Set(listings.filter((listing) => !isOpenListing(listing)).map(({ clientId }) => clientId));
  const listed = new Set(listings.map(({ propertyId }) => propertyId));
  return clients
    .filter((client) => client.stage === "closed" || closedFor.has(client.id))
    .flatMap((client) => client.propertyIds.filter((id) => !listed.has(id) && clientOfProperty(clients, id)?.id === client.id).map((propertyId) => ({ client, propertyId })));
}

interface NearbySales {
  file: MarketImport;
  area: string;
  sales: MarketRecord[];
}

/** What the newest file with recent sales around a property has there. "Recent" is counted from the day of the import, so it is the same tomorrow. */
function nearbySales(property: PropertyRecord, sold: readonly MarketRecord[], files: readonly MarketImport[], today: string): NearbySales | null {
  const areas = areasOfProperty(property, areasOf(sold));
  const found = files.filter(({ importedOn }) => importedOn >= monthsBefore(today, RECENT_MONTHS)).flatMap((file) => areas.map((area): NearbySales => {
    const oldest = monthsBefore(file.importedOn, RECENT_MONTHS);
    return { file, area, sales: sold.filter((sale) => sale.importId === file.importId && areaKey(sale.area) === areaKey(area) && (sale.soldOn ?? "") >= oldest) };
  }));
  return found.find(({ sales }) => sales.length > 0) ?? null;
}

function pastItems(library: Library): Opportunity[] {
  const { marketRecords, valuations, recordOf, isWithBroker, today } = library;
  const sold = marketRecords.filter(({ kind }) => kind === "sold");
  const files = importsOf(sold);
  const oldest = monthsBefore(today, RECENT_MONTHS);
  return pastHomes(library).flatMap(({ client, propertyId }): Opportunity[] => {
    const property = recordOf(propertyId);
    if (property === null || isWithBroker(property)) return [];
    // Its own sale, to this client or by them, is no news about its value, whichever file has it.
    if (sold.some((sale) => (sale.soldOn ?? "") >= oldest && mayBeHome(property, sale))) return [];
    const near = nearbySales(property, sold, files, today);
    if (near === null) return [];
    const { file, area, sales } = near;
    if (valuations.some((valuation) => valuation.propertyId === propertyId && dayOf(valuation.updatedAt) >= file.importedOn)) return [];
    const latest = sales.map(({ soldOn }) => soldOn ?? "").sort()[sales.length - 1];
    return [{
      id: `past:${client.id}:${propertyId}`, kind: "past", property: property.title, client: client.name,
      reason: "Homes near this past client's property have sold.",
      evidence: `${sales.length} ${sales.length === 1 ? "home" : "homes"} sold in ${area}, the last on ${dayText(latest)}.`,
      source: file.source, asOf: file.importedOn,
      nextStep: "Offer your client an updated valuation.", target: { kind: "newValuation", propertyId, clientId: client.id },
      since: file.importedOn,
      evidenceKey: `${areaKey(area)}|${file.importId}`,
    }];
  });
}

/** Leads and past clients whose home a file has with a broker: named, so nobody wonders where they went. */
function leftOut(library: Library): string[] {
  const { listings, recordOf, isWithBroker, titleOf } = library;
  const past = pastHomes(library).flatMap(({ propertyId }) => { const property = recordOf(propertyId); return property !== null && isWithBroker(property) ? [property.title] : []; });
  return Array.from(new Set([...listings.filter((listing) => isOpenElsewhere(listing, library)).map(titleOf), ...past]));
}

export function agencyOpportunities(input: OpportunityInput): OpportunityList {
  const library = libraryOf(input);
  const byAge = (items: Opportunity[]) => [...items].sort((a, b) => a.since.localeCompare(b.since) || a.property.localeCompare(b.property));
  return {
    items: [priceItems, valuationItems, refreshItems, endedItems, pastItems].flatMap((rule) => byAge(rule(library))),
    forSaleElsewhere: leftOut(library),
    uncheckedCount: input.listings.filter((listing) => isUnchecked(listing, library)).length,
  };
}

export interface DecidedOpportunity extends Opportunity {
  assignee: Assignee | null;
  isSaved: boolean;
  isDismissed: boolean;
}

/** The opportunities with what was decided about them. A dismissal of other evidence no longer counts. */
export function withDecisions(items: readonly Opportunity[], decisions: readonly OpportunityDecision[]): DecidedOpportunity[] {
  const byId = new Map(decisions.map((decision) => [decision.id, decision]));
  return items.map((item) => {
    const decision = byId.get(item.id);
    return { ...item, assignee: decision?.assignee ?? null, isSaved: decision?.isSaved ?? false, isDismissed: decision !== undefined && decision.dismissedKey === item.evidenceKey };
  });
}
