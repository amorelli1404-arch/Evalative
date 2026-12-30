/**
 * lib/marketOpportunities.ts
 *
 * The opportunities that come from the market around the agency's work
 * (lib/agencyOpportunities.ts puts them with the others):
 *
 *   lead   somebody wrote to the agency and nobody has answered
 *   sales  sales came in after a valuation was made that match its property
 *   near   a home close in size and rooms came up for sale near an active
 *          listing of the agency
 *   match  a home that came up for sale is what a buyer is looking for
 *   share  the agency's part of the sales in an area moved
 *
 * Each names the homes behind it. Like the others, what a dismissal
 * remembers is made of what was recorded or imported, never of today's date.
 */

import type { Opportunity, OpportunityInput } from "./agencyOpportunities";
import type { Lead } from "./api/leads";
import { buyersOf, isInPrice, matchesBuyer, notGiven, searchText } from "./buyerSearch";
import { formatChartValue } from "./chartScale";
import { localDay } from "./followUps";
import { groupBy } from "./groupBy";
import { LEAD_SOURCES, byUrgency, isUnanswered, momentText } from "./leads";
import { isOpenListing, type Listing } from "./listings";
import { forSaleNow, ownershipOf, reductionOf, shareChange } from "./marketOffices";
import { areaFinder, areaKey, areasOf, daysBefore, homeKey, listedSince, mayBeHome, monthsBefore, recordKey, type MarketRecord, type PropertyAddress } from "./marketRecords";
import { joinKeys } from "./pastClients";
import { valuationForListing, type PresentedValuation } from "./presentedValuation";
import { factsOf, isSimilar, missingFacts } from "./similarHomes";
import { formatAsOf } from "./sourceMeta";
import { valueRange } from "./valuationRange";
import { addressKey, type Valuation } from "./valuations";

/** A home for sale is news for this long after it came on the market. */
export const NEW_DAYS = 30;
/** Where both homes have coordinates, a new listing farther away than this is not near. */
export const NEAR_MILES = 1;
export const SHARE_MONTHS = 6;
/** A share that moved by fewer points than this is not worth a look. */
export const MIN_SHARE_POINTS = 10;
const SALE_MONTHS = 12;
const MOST_NAMED = 3;
/** As many as a dismissal remembers. */
const MOST_REMEMBERED = 100;

const money = (value: number): string => formatChartValue(value, "currency");
const dayText = (day: string): string => formatAsOf(day) ?? day;
const latest = (days: readonly string[]): string => [...days].sort().pop() ?? "";
const earliest = (days: readonly string[]): string => [...days].sort()[0] ?? "";
const sourcesOf = (records: readonly MarketRecord[]): string => Array.from(new Set(records.map(({ source }) => source).filter((source) => source !== ""))).join(", ");
/** The first few by name, and how many more there are. */
const named = (texts: readonly string[]): string => `${texts.slice(0, MOST_NAMED).join("; ")}${texts.length > MOST_NAMED ? `; and ${texts.length - MOST_NAMED} more` : ""}.`;
const keysOf = (records: readonly MarketRecord[]): string => joinKeys(records.slice(0, MOST_REMEMBERED).map((record) => `${recordKey(record)}|${record.price}`));

export interface MarketLibrary extends OpportunityInput {
  titleOf: (listing: Listing) => string;
  clientNameOf: (listing: Listing) => string | null;
  valuationsOf: (listing: Listing) => readonly Valuation[];
}

/** The first day a home for sale can have been there: its days on market, else the day its file came in. */
const seenSince = (record: MarketRecord): string => (record.daysOnMarket === null ? record.importedOn : listedSince(record));
/** On the market for a short time. A home that was in the file before and has no days on market is not new. */
const isNew = (record: MarketRecord, today: string): boolean => seenSince(record) >= daysBefore(today, NEW_DAYS) && !(record.daysOnMarket === null && record.previousPrice !== undefined);

const inAreas = (byArea: ReadonlyMap<string, readonly MarketRecord[]>, areas: readonly string[]): MarketRecord[] => areas.flatMap((area) => byArea.get(areaKey(area)) ?? []);

// ---------------------------------------------------------------------------
// Leads
// ---------------------------------------------------------------------------

export function leadItems({ leads = [] }: OpportunityInput): Opportunity[] {
  return byUrgency(leads.filter(isUnanswered)).map((lead: Lead): Opportunity => {
    const day = localDay(new Date(lead.created_at));
    const holder = lead.holder === null ? "Nobody has it yet." : `With ${lead.holder.name ?? "a colleague"}.`;
    return {
      id: `lead:${lead.id}`, kind: "lead", property: lead.property_address ?? lead.name, client: lead.property_address === null ? null : lead.name,
      reason: "This lead is waiting for an answer.",
      evidence: `Wrote ${momentText(lead.created_at)}. ${holder}`,
      source: LEAD_SOURCES[lead.source], asOf: day,
      nextStep: "Call or email them, then record it under Leads.", target: { kind: "lead", id: lead.id },
      since: lead.created_at,
      evidenceKey: `${lead.status}|${lead.messages.length}`,
      holder: lead.holder === null ? null : { id: lead.holder.id, name: lead.holder.name ?? "A colleague" },
    };
  });
}

// ---------------------------------------------------------------------------
// New sales and new competition
// ---------------------------------------------------------------------------

const dayOfValuation = ({ status, valuation }: PresentedValuation): string => (status.kind === "draft" ? localDay(new Date(valuation.updatedAt)) : status.on);

export function newSaleItems(library: MarketLibrary): Opportunity[] {
  const { listings, marketRecords, valuationsOf, titleOf, clientNameOf, today } = library;
  const oldest = monthsBefore(today, SALE_MONTHS);
  const sold = marketRecords.filter(({ kind, soldOn }) => kind === "sold" && soldOn !== null && soldOn >= oldest && soldOn <= today);
  const areasAround = areaFinder(areasOf(sold));
  const byArea = groupBy(sold, ({ area }) => [areaKey(area)]);
  return listings.filter(isOpenListing).flatMap((listing): Opportunity[] => {
    const presented = valuationForListing(valuationsOf(listing), listing);
    if (presented === null) return [];
    const { property, comparables } = presented.content;
    const home: PropertyAddress = { title: property.address, locality: property.locality };
    const made = dayOfValuation(presented);
    const used = new Set(comparables.map(({ address }) => addressKey(address)));
    const sales = inAreas(byArea, areasAround(home))
      .filter((sale) => sale.importedOn > made && !used.has(addressKey(sale.address)) && !mayBeHome(home, sale) && isSimilar(factsOf(sale), property))
      .sort((a, b) => (b.soldOn ?? "").localeCompare(a.soldOn ?? "") || a.id.localeCompare(b.id));
    if (sales.length === 0) return [];
    const value = valueRange(presented.content);
    const range = value.status === "ok" ? value.range : null;
    const outside = range === null ? 0 : sales.filter(({ price }) => price < range.low || price > range.high).length;
    const against = range === null ? "" : ` Your range is ${money(range.low)} to ${money(range.high)}; before adjustments, ${outside === 0 ? (sales.length === 1 ? "this sale is inside it" : "all of them are inside it") : `${outside} of ${sales.length} ${outside === 1 ? "is" : "are"} outside it`}.`;
    return [{
      id: `sales:${listing.id}`, kind: "sales", property: titleOf(listing), client: clientNameOf(listing),
      reason: `${sales.length === 1 ? "A sale that matches this property" : `${sales.length} sales that match this property`} came in after the valuation of ${dayText(made)}.`,
      evidence: `${named(sales.map((sale) => `${sale.address}, ${money(sale.price)}, sold ${dayText(sale.soldOn ?? "")}`))}${against}`,
      source: sourcesOf(sales), asOf: latest(sales.map(({ importedOn }) => importedOn)),
      nextStep: "Compare the new sales, and add the ones that fit to the valuation.", target: { kind: "valuation", id: presented.valuation.id },
      since: earliest(sales.map(({ importedOn }) => importedOn)),
      evidenceKey: keysOf(sales),
    }];
  });
}

const EARTH_MILES = 3958.8;
const radians = (degrees: number): number => (degrees * Math.PI) / 180;
/** Straight-line miles between two homes; null unless both have coordinates. */
export function milesBetween(a: Pick<MarketRecord, "latitude" | "longitude">, b: Pick<MarketRecord, "latitude" | "longitude">): number | null {
  if (a.latitude === undefined || a.longitude === undefined || b.latitude === undefined || b.longitude === undefined) return null;
  const [north, east] = [radians(b.latitude - a.latitude), radians(b.longitude - a.longitude)];
  const h = Math.sin(north / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(east / 2) ** 2;
  return 2 * EARTH_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function newCompetitionItems(library: MarketLibrary): Opportunity[] {
  const { listings, marketRecords, recordOf, titleOf, clientNameOf, ownOffices = [], today } = library;
  const { ownerOf } = ownershipOf({ ownOffices, listings, recordOf });
  const fresh = forSaleNow(marketRecords, today).filter((record) => isNew(record, today) && ownerOf(record) !== "ours");
  const areasAround = areaFinder(areasOf(fresh));
  const byArea = groupBy(fresh, ({ area }) => [areaKey(area)]);
  const atAddress = groupBy(marketRecords.filter(({ latitude }) => latitude !== undefined), ({ address }) => [addressKey(address)]);
  return listings.filter(({ stage }) => stage === "active").flatMap((listing): Opportunity[] => {
    const property = recordOf(listing.propertyId);
    if (property === null) return [];
    const facts = { sqft: property.livingAreaSqft ?? null, bedrooms: property.bedrooms ?? null, bathrooms: property.bathrooms ?? null, propertyType: property.propertyType };
    // Without its own size and bedrooms every home would be similar.
    if (missingFacts(facts).length > 0) return [];
    const own = (atAddress.get(addressKey(property.title)) ?? []).find((record) => mayBeHome(property, record)) ?? null;
    const near = inAreas(byArea, areasAround(property)).flatMap((record) => {
      const miles = own === null ? null : milesBetween(own, record);
      return mayBeHome(property, record) || !isSimilar(factsOf(record), facts) || (miles !== null && miles > NEAR_MILES) ? [] : [{ record, miles }];
    }).sort((a, b) => (a.miles ?? NEAR_MILES) - (b.miles ?? NEAR_MILES) || a.record.id.localeCompare(b.record.id));
    if (near.length === 0) return [];
    const records = near.map(({ record }) => record);
    const lower = listing.listPrice === null ? 0 : records.filter(({ price }) => price < (listing.listPrice ?? 0)).length;
    return [{
      id: `near:${listing.id}`, kind: "near", property: titleOf(listing), client: clientNameOf(listing),
      reason: `${near.length === 1 ? "A similar home" : `${near.length} similar homes`} came up for sale near your listing.`,
      evidence: `${named(near.map(({ record, miles }) => `${record.address}, asking ${money(record.price)}, ${miles === null ? `in ${record.area}` : `${miles.toFixed(1)} mi away`}, ${record.office === undefined ? "office not in the file" : record.office}`))}${listing.listPrice === null ? "" : ` You ask ${money(listing.listPrice)}; ${lower === 0 ? "none asks less" : `${lower} ${lower === 1 ? "asks" : "ask"} less`}.`}`,
      source: sourcesOf(records), asOf: latest(records.map(({ importedOn }) => importedOn)),
      nextStep: "Compare prices and condition, and tell your client what is new.", target: { kind: "listing", id: listing.id },
      since: earliest(records.map(seenSince)),
      evidenceKey: keysOf(records),
    }];
  });
}

// ---------------------------------------------------------------------------
// Buyers
// ---------------------------------------------------------------------------

export function buyerItems({ clients, marketRecords, listings, recordOf, ownOffices = [], today }: OpportunityInput): Opportunity[] {
  const buyers = buyersOf(clients).filter(({ client }) => client.doNotContact !== true);
  if (buyers.length === 0) return [];
  const listed = forSaleNow(marketRecords, today);
  const { listingOf } = ownershipOf({ ownOffices, listings, recordOf });
  return buyers.flatMap((buyer): Opportunity[] => {
    const { client, search } = buyer;
    // New on the market, or its price came down to what they can pay.
    const found = listed.filter((record) => {
      const reduction = reductionOf(record);
      return (isNew(record, today) || (reduction?.basis === "file" && !isInPrice(reduction.from, search))) && matchesBuyer(record, buyer)
        // Someone who sells and buys is not told about the home they are selling.
        && listingOf(record)?.clientId !== client.id;
    }).sort((a, b) => seenSince(b).localeCompare(seenSince(a)) || a.id.localeCompare(b.id));
    if (found.length === 0) return [];
    const missing = Array.from(new Set(found.flatMap((record) => notGiven(record, search))));
    return [{
      id: `match:${client.id}`, kind: "match", property: client.name, client: null,
      reason: `${found.length === 1 ? "A new listing matches" : `${found.length} new listings match`} what this buyer is looking for.`,
      evidence: `${named(found.map((record) => `${record.address}, ${record.area}, asking ${money(record.price)}`))} They want: ${searchText(search)}.${missing.length === 0 ? "" : ` Not in the file for every home: ${missing.join(", ")}.`}`,
      source: sourcesOf(found), asOf: latest(found.map(({ importedOn }) => importedOn)),
      nextStep: "Check in your MLS that they are still for sale, then tell your client.", target: { kind: "client", id: client.id },
      since: earliest(found.map(seenSince)),
      evidenceKey: joinKeys(found.slice(0, MOST_REMEMBERED).map((record) => `${homeKey(record)}|${record.price}`)),
    }];
  });
}

// ---------------------------------------------------------------------------
// Market share
// ---------------------------------------------------------------------------

export function shareItems({ marketRecords, listings, recordOf, ownOffices = [], today }: OpportunityInput): Opportunity[] {
  const ownership = ownershipOf({ ownOffices, listings, recordOf });
  if (!ownership.isKnown) return [];
  const sold = marketRecords.filter(({ kind, soldOn }) => kind === "sold" && soldOn !== null && soldOn <= today);
  const byArea = groupBy(sold, ({ area }) => [areaKey(area)]);
  return areasOf(sold).flatMap((area): Opportunity[] => {
    const change = shareChange(byArea.get(areaKey(area)) ?? [], area, SHARE_MONTHS, ownership);
    if (change === null || Math.abs(change.points) < MIN_SHARE_POINTS) return [];
    const { now, before, points, to, source } = change;
    const way = points > 0 ? "up" : "down";
    return [{
      id: `share:${areaKey(area)}`, kind: "share", property: area, client: null,
      reason: `Your share of the sales here is ${way} by ${Math.round(Math.abs(points))} percentage points.`,
      evidence: `${now.ours} of ${now.known} sales in the ${SHARE_MONTHS} months to ${dayText(to)} were yours (${Math.round(now.percent)}%), against ${before.ours} of ${before.known} in the ${SHARE_MONTHS} months before (${Math.round(before.percent)}%). Only sales whose listing office is in your files are counted.`,
      source, asOf: to,
      nextStep: points > 0 ? "See which offices lost sales here, and plan where to go on." : "See which offices gained sales here, and at what prices.", target: { kind: "competitors", area },
      since: to,
      // The same movement in the next file is no new evidence.
      evidenceKey: `${way}|${Math.round(now.percent / 10)}`,
    }];
  });
}
