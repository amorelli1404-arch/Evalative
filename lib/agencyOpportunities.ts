/**
 * lib/agencyOpportunities.ts
 *
 * What the agency could act on, by rules anybody can check, from its own
 * records and the files it imported. Nothing is looked up and nothing is
 * predicted: an opportunity never says that an owner wants to sell.
 *
 *   price      an active listing of its own has been on the market longer than
 *              the local median, or for the number of days the agency set:
 *              review the price
 *   valuation  a lead or an appointment has no valuation: prepare one
 *   refresh    the valuation of an open listing is older than 90 days: refresh it
 *   ended      a listing in an imported file expired, was withdrawn or was
 *              cancelled in the last 12 months: review it
 *   past       there is a reason to get in touch with a past client
 *              (lib/pastClients.ts)
 *   lead, sales, near, match, share
 *              what the market and the leads bring (lib/marketOpportunities.ts)
 *
 * The order is that of OPPORTUNITY_RULES, and within a rule the one that has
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

import type { Lead } from "./api/leads";
import { WEEK_DAYS } from "./buyerActivity";
import { formatChartValue } from "./chartScale";
import type { Client } from "./clients";
import { daysText } from "./daysText";
import { localDay } from "./followUps";
import { groupBy } from "./groupBy";
import { isBeforeSigning, isOpenListing, priceReview, type Listing, type TypicalDays } from "./listings";
import { MIN_SHARE_SALES } from "./marketOffices";
import { MIN_SHARE_POINTS, NEAR_MILES, NEW_DAYS, SHARE_MONTHS, buyerItems, leadItems, newCompetitionItems, newSaleItems, shareItems } from "./marketOpportunities";
import { offersToAnswer, quietListing, updateDue } from "./listingActions";
import { OFF_STATUSES, daysBefore, homeKey, mayBeHome, mayBeListed, monthsBefore, type MarketRecord, type PropertyAddress } from "./marketRecords";
import type { Assignee, OpportunityDecision } from "./opportunityDecisions";
import { DEFAULT_CONTACT_EVERY_DAYS, DEFAULT_STALE_AFTER_DAYS, type OpportunitySettings } from "./opportunitySettings";
import { RECENT_MONTHS, isKnownEvidence, joinKeys, pastClientReminders, type PastClientList, type Reminder } from "./pastClients";
import { valuationForListing, valuationToOpen, valuationsByProperty, type PresentedValuation } from "./presentedValuation";
import type { PropertyRecord } from "./propertyRecords";
import { formatAsOf } from "./sourceMeta";
import { placeInRange, valueRange } from "./valuationRange";
import { addressKey, type Valuation } from "./valuations";

export const REFRESH_AFTER_DAYS = 90;

export const OPPORTUNITY_RULES = {
  lead: { label: "Answer a lead", rule: "Somebody wrote to you and nobody has answered yet." },
  offer: { label: "Answer an offer", rule: "An offer on your active listing is still open." },
  price: { label: "Review the price", rule: `Your active listing has been on the market longer than the local median, or for as many days as you set below (${DEFAULT_STALE_AFTER_DAYS} unless you change it).` },
  sales: { label: "Check new comparable sales", rule: "Sales that match the property of a valuation came in with a file after it was made: same area, last 12 months, close in size and rooms." },
  near: { label: "New competing listing", rule: `A home close in size and rooms came on the market in the last ${NEW_DAYS} days in the area of your active listing. Where your files have coordinates for both, it is within ${NEAR_MILES} mile.` },
  marketing: { label: "Review the marketing", rule: "Your active listing had no inquiry, showing or offer for as many days as you set below. Only for listings where you record them, and off until you set a number." },
  update: { label: "Prepare the seller update", rule: "The last seller update of an active listing is a week old. A listing without any update yet is not named here." },
  valuation: { label: "Prepare a valuation", rule: "A lead or an appointment has no valuation yet." },
  refresh: { label: "Refresh the valuation", rule: `The valuation of an open listing is more than ${REFRESH_AFTER_DAYS} days old.` },
  match: { label: "New match for a buyer", rule: `A home that came on the market in the last ${NEW_DAYS} days, or whose price came down, fits what an open buyer is looking for. Add that to the client first.` },
  ended: { label: "Review an ended listing", rule: `A listing in your imported files expired, was withdrawn or was cancelled in the last ${RECENT_MONTHS} months.` },
  share: { label: "Your market share moved", rule: `Your part of the sales in an area moved by ${MIN_SHARE_POINTS} percentage points or more between two periods of ${SHARE_MONTHS} months. It takes ${MIN_SHARE_SALES} sales with a listing office in each.` },
  past: { label: "Contact a past client", rule: `The anniversary of their purchase is near, homes close to theirs sold in the newest file you imported, or their home has an updated value. One reminder for each client, and none for ${DEFAULT_CONTACT_EVERY_DAYS} days after you contact them or dismiss it, unless you change that below.` },
} as const;
export type OpportunityKind = keyof typeof OPPORTUNITY_RULES;
export const OPPORTUNITY_KINDS = Object.keys(OPPORTUNITY_RULES) as OpportunityKind[];

/** What its button opens. */
export type OpportunityTarget =
  | { kind: "listing"; id: string }
  | { kind: "valuation"; id: string }
  | { kind: "newValuation"; propertyId: string | null; clientId: string | null }
  | { kind: "client"; id: string }
  | { kind: "market"; area: string }
  | { kind: "competitors"; area: string }
  | { kind: "lead"; id: string };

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
  /** For a past client: every reason by itself, and who the message is for. */
  reminder?: Reminder;
  /** For a lead: whose it is under Leads, which is where it is given to somebody. */
  holder?: Assignee | null;
}

export interface OpportunityInput {
  listings: readonly Listing[];
  clients: readonly Client[];
  valuations: readonly Valuation[];
  marketRecords: readonly MarketRecord[];
  recordOf: (propertyId: string | null) => PropertyRecord | null;
  typicalOf: (listing: Listing) => TypicalDays | null;
  /** The unanswered leads this person can act on; none outside an agency. */
  leads?: readonly Lead[];
  /** The agency's own offices as its files name them (ownOfficesIn). */
  ownOffices?: readonly string[];
  settings: Pick<OpportunitySettings, "contactEveryDays" | "staleAfterDays"> & Partial<Pick<OpportunitySettings, "quietAfterDays">>;
  /** YYYY-MM-DD */
  today: string;
}

export interface OpportunityList {
  items: Opportunity[];
  /** Homes left out because an imported file has them for sale or under contract. */
  forSaleElsewhere: string[];
  /** How many leads and appointments have no property on file, so they could not be checked. */
  uncheckedCount: number;
  /** How many past clients were contacted too recently for a reminder. */
  restingCount: number;
}

const dayText = (day: string): string => formatAsOf(day) ?? day;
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
  /** The valuations that can be about a listing's property. */
  valuationsOf: (listing: Listing) => readonly Valuation[];
  /** What can be about one home, by its street address as addresses are compared. */
  listingsAt: ReadonlyMap<string, readonly Listing[]>;
  soldAt: ReadonlyMap<string, readonly MarketRecord[]>;
  /** An imported file has this home with a broker. */
  isWithBroker: (property: PropertyAddress | null) => boolean;
}

function libraryOf(input: OpportunityInput): Library {
  const { listings, marketRecords, recordOf } = input;
  const atAddress = (records: readonly MarketRecord[]) => groupBy(records, ({ address }) => [addressKey(address)]);
  const listedAt = atAddress(marketRecords.filter(({ kind }) => kind === "asking" || kind === "held"));
  const clientsById = groupBy(input.clients, ({ id }) => [id]);
  const valuationsAbout = valuationsByProperty(input.valuations);
  return {
    ...input,
    titleOf: (listing) => recordOf(listing.propertyId)?.title ?? NO_PROPERTY,
    clientNameOf: (listing) => clientsById.get(listing.clientId ?? "")?.[0].name ?? null,
    valuationsOf: (listing) => valuationsAbout.get(listing.propertyId) ?? [],
    listingsAt: groupBy(listings, ({ propertyId }) => { const property = recordOf(propertyId); return property === null ? [] : [addressKey(property.title)]; }),
    soldAt: atAddress(marketRecords.filter(({ kind }) => kind === "sold")),
    isWithBroker: (property) => property !== null && (listedAt.get(addressKey(property.title)) ?? []).some((record) => mayBeListed(property, record)),
  };
}

/** Until the agreement is signed, a home that is for sale may be another broker's listing. */
const isOpenElsewhere = (listing: Listing, { recordOf, isWithBroker }: Library): boolean => isBeforeSigning(listing) && isWithBroker(recordOf(listing.propertyId));
const isUnchecked = (listing: Listing, { recordOf }: Library): boolean => isBeforeSigning(listing) && recordOf(listing.propertyId) === null;
const isLeftOut = (listing: Listing, library: Library): boolean => isUnchecked(listing, library) || isOpenElsewhere(listing, library);

function priceItems(library: Library): Opportunity[] {
  const { listings, valuationsOf, typicalOf, today, settings, titleOf, clientNameOf } = library;
  return listings.flatMap((listing): Opportunity[] => {
    const review = priceReview(listing, typicalOf(listing), today, settings.staleAfterDays);
    if (review.status !== "review" || listing.listedOn === null) return [];
    const { days, typical, isPastTypical, isStale } = review;
    const presented = valuationForListing(valuationsOf(listing), listing);
    const value = presented === null ? null : valueRange(presented.content);
    const range = value?.status === "ok" ? value.range : null;
    const pastDays = [...(isPastTypical && typical !== null ? [typical.days] : []), ...(isStale ? [settings.staleAfterDays] : [])];
    const place = listing.listPrice === null || range === null ? "" : ` ${placeInRange(listing.listPrice, range)}, ${money(range.low)} to ${money(range.high)}.`;
    return [{
      id: `price:${listing.id}`, kind: "price", property: titleOf(listing), client: clientNameOf(listing),
      reason: isPastTypical ? "Your listing has been on the market longer than is typical nearby." : `Your listing has been on the market for ${daysText(settings.staleAfterDays)} or more.`,
      evidence: `${daysText(days)} on market. ${typical === null ? "The local median is not known." : `Local typical: ${daysText(typical.days)} (${typical.basis}).`}${listing.listPrice === null ? "" : ` List price ${money(listing.listPrice)}.`}${place}`,
      source: typical === null || typical.kind === "entered" ? "Your listing" : "Your listing and the sales you imported", asOf: today,
      nextStep: "Review the price with your client.", target: { kind: "listing", id: listing.id },
      since: daysAfter(listing.listedOn, Math.min(...pastDays)),
      // Dismissed for its number of days alone, it comes back once it passes the local median.
      evidenceKey: `${listing.listedOn}|${listing.listPrice}|${isPastTypical && typical !== null ? typical.version ?? typical.days : DAYS_ONLY.slice(1)}`,
    }];
  });
}

function offerItems({ listings, today, titleOf, clientNameOf }: Library): Opportunity[] {
  return listings.flatMap((listing): Opportunity[] => {
    const offers = offersToAnswer(listing);
    if (offers.length === 0) return [];
    const [first] = offers;
    const amount = first.amount === undefined ? "" : ` of ${money(first.amount)}`;
    const answer = first.answerBy === undefined ? "" : first.answerBy < today ? ` It was to be answered by ${dayText(first.answerBy)}.` : ` Answer it by ${dayText(first.answerBy)}.`;
    return [{
      id: `offer:${listing.id}`, kind: "offer", property: titleOf(listing), client: clientNameOf(listing),
      reason: offers.length === 1 ? "An offer is waiting for an answer." : `${offers.length} offers are waiting for an answer.`,
      evidence: `Offer${amount} from ${dayText(first.on)}.${answer}`, source: "Your listing", asOf: first.on,
      nextStep: "Go through it with your client and record the answer.", target: { kind: "listing", id: listing.id },
      since: first.on, evidenceKey: offers.map(({ id, answerBy }) => `${id}|${answerBy ?? ""}`).join(","),
    }];
  });
}

function marketingItems({ listings, today, settings, titleOf, clientNameOf }: Library): Opportunity[] {
  return listings.flatMap((listing): Opportunity[] => {
    const quiet = quietListing(listing, settings.quietAfterDays, today);
    if (quiet === null || listing.listedOn === null) return [];
    const from = quiet.lastOn ?? listing.listedOn;
    return [{
      id: `marketing:${listing.id}`, kind: "marketing", property: titleOf(listing), client: clientNameOf(listing),
      reason: "No buyer has been in touch about your listing for a while.",
      evidence: `No inquiry, showing or offer recorded for ${daysText(quiet.days)}, since ${dayText(from)}.`, source: "Your listing", asOf: today,
      nextStep: "Look at the photos, the description and where it is advertised.", target: { kind: "listing", id: listing.id },
      since: daysAfter(from, settings.quietAfterDays ?? 0), evidenceKey: from,
    }];
  });
}

/** Only where updates are prepared: an agency that sends none is not reminded of every listing it has. */
function updateItems({ listings, today, titleOf, clientNameOf }: Library): Opportunity[] {
  return listings.flatMap((listing): Opportunity[] => {
    const due = updateDue(listing, today);
    if (due === null || due.lastOn === null) return [];
    return [{
      id: `update:${listing.id}`, kind: "update", property: titleOf(listing), client: clientNameOf(listing),
      reason: "Your client's weekly update is due.",
      evidence: `The last one was prepared ${dayText(due.lastOn)}, ${daysText(due.days)} ago.`, source: "Your listing", asOf: due.lastOn,
      nextStep: "Prepare the seller update.", target: { kind: "listing", id: listing.id },
      since: daysAfter(due.lastOn, WEEK_DAYS), evidenceKey: due.lastOn,
    }];
  });
}

function valuationItems(library: Library): Opportunity[] {
  const { listings, valuationsOf, titleOf, clientNameOf } = library;
  return listings.flatMap((listing): Opportunity[] => {
    if (!isBeforeSigning(listing) || valuationForListing(valuationsOf(listing), listing) !== null || isLeftOut(listing, library)) return [];
    const started = valuationToOpen(valuationsOf(listing), listing);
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
  const { listings, valuationsOf, today, titleOf, clientNameOf } = library;
  return listings.filter(isOpenListing).flatMap((listing): Opportunity[] => {
    const presented = valuationForListing(valuationsOf(listing), listing);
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
function isOwnHome(record: MarketRecord, endedOn: string, { listingsAt, recordOf }: Library): boolean {
  return (listingsAt.get(addressKey(record.address)) ?? []).some((listing) => {
    const property = recordOf(listing.propertyId);
    return property !== null && mayBeListed(property, record) && (isOpenListing(listing) || (listing.closesOn ?? listing.endedOn ?? dayOf(listing.updatedAt)) >= endedOn);
  });
}

function endedItems(library: Library): Opportunity[] {
  const { marketRecords, soldAt, isWithBroker, today } = library;
  const oldest = monthsBefore(today, RECENT_MONTHS);
  return marketRecords.flatMap((record): Opportunity[] => {
    if (record.kind !== "off" || record.offStatus === undefined) return [];
    const home = { title: record.address, locality: record.area };
    const endedOn = record.offOn ?? record.importedOn;
    const soldSince = record.offOn ?? oldest;
    const hasSold = (soldAt.get(addressKey(record.address)) ?? []).some((sale) => (sale.soldOn ?? "") >= soldSince && mayBeHome(home, sale));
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

/** Leads and past clients whose home a file has with a broker: named, so nobody wonders where they went. */
function leftOut(library: Library, { withBroker }: PastClientList): string[] {
  const { listings, titleOf } = library;
  return Array.from(new Set([...listings.filter((listing) => isOpenElsewhere(listing, library)).map(titleOf), ...withBroker]));
}

export function agencyOpportunities(input: OpportunityInput): OpportunityList {
  const library = libraryOf(input);
  const past = pastClientReminders({ ...library, contactEveryDays: input.settings.contactEveryDays });
  const byAge = (items: Opportunity[]) => [...items].sort((a, b) => a.since.localeCompare(b.since) || a.property.localeCompare(b.property));
  return {
    items: [...[leadItems, offerItems, priceItems, newSaleItems, newCompetitionItems, marketingItems, updateItems, valuationItems, refreshItems, buyerItems, endedItems, shareItems].map((rule) => rule(library)), past.items].flatMap(byAge),
    forSaleElsewhere: leftOut(library, past),
    restingCount: past.restingCount,
    uncheckedCount: input.listings.filter((listing) => isUnchecked(listing, library)).length,
  };
}

export interface DecidedOpportunity extends Opportunity {
  assignee: Assignee | null;
  isSaved: boolean;
  isDismissed: boolean;
  /** Marked as done on the evidence it still has. */
  isDone: boolean;
  doneOn: string | null;
}

/** Ends the key of a price alert that is there for the number of days alone. */
const DAYS_ONLY = "|days";

/**
 * What was decided about a past client's reminder. Before there was one for each client, there was one for each of their
 * homes: those count together, and what was dismissed for one home says nothing about another.
 */
function decisionOn(item: Opportunity, decisions: readonly OpportunityDecision[], byId: ReadonlyMap<string, OpportunityDecision>): OpportunityDecision | undefined {
  if (item.kind !== "past" || byId.has(item.id)) return byId.get(item.id);
  // The list is in the order of the decisions, which tells two of one day apart.
  const older = decisions.filter(({ id }) => id.startsWith(`${item.id}:`)).reverse().sort((a, b) => b.changedOn.localeCompare(a.changedOn));
  if (older.length === 0) return undefined;
  const dismissed = older.flatMap(({ dismissedKey }) => (dismissedKey === null ? [] : [dismissedKey]));
  return {
    id: item.id, title: older[0].title, changedOn: "",
    assignee: older.find(({ assignee }) => assignee !== null)?.assignee ?? null,
    isSaved: older.some(({ isSaved }) => isSaved),
    dismissedKey: dismissed.length > 0 ? joinKeys(dismissed) : null,
  };
}

/** Rules that name several homes: one home fewer is nothing new to look at. */
const NAMES_HOMES: readonly OpportunityKind[] = ["sales", "near", "match"];

/** A dismissed reminder counts as handled for as long as a contact does, whatever is new. */
function isDismissedBy({ kind, evidenceKey, reminder }: Opportunity, decision: OpportunityDecision | undefined): boolean {
  if (decision === undefined || decision.dismissedKey === null) return false;
  // Dismissed as past the local median: that the median is gone since is no new reason to look.
  if (kind === "price" && evidenceKey.endsWith(DAYS_ONLY) && decision.dismissedKey.startsWith(evidenceKey.slice(0, -DAYS_ONLY.length + 1))) return true;
  if (NAMES_HOMES.includes(kind)) return isKnownEvidence(evidenceKey, decision.dismissedKey);
  if (reminder === undefined) return decision.dismissedKey === evidenceKey;
  return decision.changedOn > reminder.quietSince || isKnownEvidence(evidenceKey, decision.dismissedKey);
}

/** The opportunities with what was decided about them. A dismissal of other evidence no longer counts. */
export function withDecisions(items: readonly Opportunity[], decisions: readonly OpportunityDecision[]): DecidedOpportunity[] {
  const byId = new Map(decisions.map((decision) => [decision.id, decision]));
  // Those about one home of a past client, from before: past:client:home.
  const perHome = decisions.filter(({ id }) => id.split(":").length > 2);
  return items.map((item) => {
    const decision = decisionOn(item, perHome, byId);
    const isDismissed = isDismissedBy(item, decision);
    // Done counts as a dismissal does: until the evidence is another.
    const isDone = !isDismissed && decision?.doneKey != null && isDismissedBy(item, { ...decision, dismissedKey: decision.doneKey });
    return { ...item, assignee: decision?.assignee ?? null, isSaved: decision?.isSaved ?? false, isDismissed, isDone, doneOn: isDone ? decision?.doneOn ?? null : null };
  });
}
