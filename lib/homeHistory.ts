/**
 * lib/homeHistory.ts
 *
 * What the agency's own records say happened to one home before: its sales,
 * how its listing stood in the files, what the agency itself did with it. A
 * file names a home by its address only, so a match is "may be this home" and
 * never more. It is no full listing history: a file's word of a listing takes
 * the place of the word before it.
 */

import type { Client } from "./clients";
import { formatChartValue } from "./chartScale";
import { isEndedUnsold, isSoldListing, stageText, type Listing } from "./listings";
import { OFF_STATUSES, lastConfirmed, mayBeListed, type MarketRecord, type PropertyAddress } from "./marketRecords";
import { homeOfDeal } from "./pastDeals";
import { isSameHome } from "./sameHome";
import { cutOf } from "./similarHomes";
import { formatAsOf } from "./sourceMeta";

export interface HomeEvent {
  id: string;
  /** YYYY-MM-DD; null when the day is not known. Newest first in the list. */
  on: string | null;
  what: string;
  /** The figures behind it, or an empty text. */
  detail: string;
  source: string;
  /** From a file, matched by its address. */
  isPossibleMatch: boolean;
}

const money = (value: number): string => formatChartValue(value, "currency");
const dayText = (day: string): string => formatAsOf(day) ?? day;
const join = (...parts: (string | false | null | undefined)[]): string => parts.filter((part): part is string => typeof part === "string" && part !== "").join(", ");

function eventOf(record: MarketRecord): HomeEvent {
  const { id, kind, price, soldOn, daysOnMarket, listPrice, originalPrice, offStatus, offOn, source, importedOn } = record;
  const about = { id: `file:${id}`, source: `${source}, imported ${dayText(importedOn)}`, isPossibleMatch: true };
  const days = daysOnMarket === null ? null : `${daysOnMarket} days on market`;
  if (kind === "sold") return { ...about, on: soldOn, what: `Sold for ${money(price)}`, detail: join(listPrice !== undefined && `list price ${money(listPrice)}`, originalPrice !== undefined && originalPrice !== listPrice && `first listed for ${money(originalPrice)}`, days) };
  if (kind === "off") return { ...about, on: offOn ?? null, what: `Listing ${OFF_STATUSES[offStatus ?? "expired"].toLowerCase()} without a sale`, detail: join(`last asked ${money(price)}`, days) };
  const cut = cutOf(record);
  return { ...about, on: lastConfirmed(record), what: kind === "held" ? `Under contract or on hold at ${money(price)}` : `For sale at ${money(price)}`, detail: join(cut !== null && `asked ${money(cut.from)} before`, days) };
}

/** What the agency did with it itself. The sale prices of the profit records stay out: they are the owners' own. */
function ownEvents(home: PropertyAddress, { listings, clients, recordOf, exceptListingId }: HomeHistoryInput): HomeEvent[] {
  const source = "Your agency's records";
  const listed = listings.filter((listing) => {
    if (listing.id === exceptListingId || !(isSoldListing(listing) || isEndedUnsold(listing))) return false;
    const property = recordOf(listing.propertyId);
    return property !== null && isSameHome(property, home);
  }).map((listing): HomeEvent => ({
    id: `listing:${listing.id}`, on: isSoldListing(listing) ? listing.closesOn : listing.endedOn ?? null, isPossibleMatch: false, source,
    what: isSoldListing(listing) ? `Your listing closed${listing.soldPrice === undefined ? "" : ` at ${money(listing.soldPrice)}`}` : `Your listing: ${stageText(listing).toLowerCase()}`,
    detail: join(listing.listPrice !== null && `last list price ${money(listing.listPrice)}`),
  }));
  const bought = clients.flatMap(({ pastDeals = [] }) => pastDeals.filter((deal) => isSameHome(homeOfDeal(deal), home)).map((deal): HomeEvent => ({ id: `deal:${deal.id}`, on: deal.closedOn, what: "Bought by a client of yours", detail: "", source, isPossibleMatch: false })));
  return [...listed, ...bought];
}

export interface HomeHistoryInput {
  marketRecords: readonly MarketRecord[];
  listings: readonly Listing[];
  clients: readonly Client[];
  recordOf: (propertyId: string | null) => PropertyAddress | null;
  /** The listing the history is shown on. */
  exceptListingId?: string;
}

export function homeHistory(home: PropertyAddress, input: HomeHistoryInput): HomeEvent[] {
  if (home.title.trim() === "") return [];
  const filed = input.marketRecords.filter((record) => mayBeListed(home, record)).map(eventOf);
  return [...filed, ...ownEvents(home, input)].sort((a, b) => (b.on ?? "").localeCompare(a.on ?? "") || a.id.localeCompare(b.id));
}

/** Said when there is nothing: the records are not the whole past of a home. */
export const NO_HISTORY = "Nothing about this home is in your records. That does not mean it was never listed or sold.";
