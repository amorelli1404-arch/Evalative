"use client";

/**
 * components/dashboard/agency/useListingMarket.ts
 *
 * What is known about the market around a listing's property: comparable
 * homes and the typical days on market. The typical days are the agent's own
 * figure, else the median of the agency's imported records, else that of the
 * listings found when the property was looked up. Nothing is filled in for what is missing.
 */

import { useCallback, useMemo } from "react";
import type { ComparableSale, PropertyMarketData } from "../../../lib/api/client";
import { getPropertyMarketData } from "../../../lib/api/client";
import { useAccountService } from "../../../lib/api/accountService";
import { usePropertyMarketData } from "../../../lib/api/hooks";
import { localDay } from "../../../lib/followUps";
import { joinComparables } from "../../../lib/listingComparables";
import { isOpenListing, type EnteredComparable, type Listing, type TypicalDays } from "../../../lib/listings";
import { typicalFromRecords } from "../../../lib/marketRecords";
import type { PricingComparable } from "../../../lib/pricingStrategy";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { isSampleId, sampleComparables, sampleTypicalDays } from "../../../lib/sampleAgency";
import useSWR from "swr";
import { useAgency } from "./AgencyProvider";

/** Who published the looked-up listings, for the line beside them. */
export const LOOKUP_SOURCE = "Listings near the property, from the property data provider (RentCast)";

export interface ListingMarket {
  /** Sorted by distance, the agent's own first. */
  comparables: readonly PricingComparable[];
  /** Looked-up homes the agent typed in too, by address: only the agent's own is counted. */
  replaced: readonly string[];
  typical: TypicalDays | null;
  isLoading: boolean;
  hasFailed: boolean;
  /** Null when nothing was looked up. */
  source: string | null;
}

function fromLookup(comp: ComparableSale, index: number): PricingComparable[] {
  const price = comp.listing_price;
  if (price === null || price === undefined || price <= 0) return [];
  return [{ id: `lookup-${index}`, address: comp.formatted_address ?? "Address not given", price, sqft: comp.square_footage || null, distanceMiles: comp.distance_miles ?? null, daysOnMarket: comp.days_on_market ?? null, kind: "asking", source: "lookup" }];
}

const fromAgent = (comp: EnteredComparable): PricingComparable => ({ ...comp, distanceMiles: null, source: "entered" });

function typicalFromLookup(market: PropertyMarketData | undefined): TypicalDays | null {
  const days = market?.market_velocity?.median_days_on_market ?? null;
  if (days === null) return null;
  const count = market?.market_velocity?.comp_count ?? 0;
  return { days, basis: count > 0 ? `median of ${count} comparable listings` : "median of comparable listings", kind: "lookup" };
}

const typicalFromAgent = (listing: Pick<Listing, "typicalDaysEntered">): TypicalDays | null =>
  listing.typicalDaysEntered === null ? null : { days: listing.typicalDaysEntered, basis: "entered by the agent", kind: "entered" };

/** The agent's own figure wins: they typed it in on purpose. The agency's records come next: they are of homes that sold. */
const typicalOf = (listing: Listing, fromRecords: TypicalDays | null, market: PropertyMarketData | undefined): TypicalDays | null =>
  typicalFromAgent(listing) ?? fromRecords ?? (isSampleId(listing.propertyId) ? sampleTypicalDays(listing.propertyId) : typicalFromLookup(market));

/** The local median of the agency's own records around a property. */
function useRecordMedian(): (record: PropertyRecord | null) => TypicalDays | null {
  const { marketRecords, isSample } = useAgency();
  const today = localDay(new Date());
  return useCallback((record) => typicalFromRecords(marketRecords, record, today, isSample), [marketRecords, isSample, today]);
}

export function useListingMarket(listing: Listing | null, record: PropertyRecord | null): ListingMarket {
  const isSynced = record?.status === "synced";
  const fromRecords = useRecordMedian();
  const { marketData, isLoading, error } = usePropertyMarketData(isSynced ? record.id : undefined, isSynced);
  return useMemo(() => {
    if (listing === null) return { comparables: [], replaced: [], typical: null, isLoading: false, hasFailed: false, source: null };
    const isSample = isSampleId(listing.propertyId);
    const found = isSample ? sampleComparables(listing.propertyId) : (marketData?.comparables ?? []).flatMap(fromLookup);
    return {
      ...joinComparables(listing.comparables.map(fromAgent), [...found].sort((a, b) => (a.distanceMiles ?? Infinity) - (b.distanceMiles ?? Infinity))),
      typical: typicalOf(listing, fromRecords(record), marketData),
      // A refresh that failed leaves what was loaded before in place, so nothing is missing then.
      isLoading: isSynced && isLoading && error === undefined,
      hasFailed: isSynced && error !== undefined && marketData === undefined,
      source: isSample ? "Sample data" : isSynced ? LOOKUP_SOURCE : null,
    };
  }, [listing, record, fromRecords, marketData, isSynced, isLoading, error]);
}

/** The typical days without anything that was looked up: what the agent entered, else the agency's own imported sales. */
export function useOwnTypicalDays(recordOf: (propertyId: string | null) => PropertyRecord | null): (listing: Listing) => TypicalDays | null {
  const fromRecords = useRecordMedian();
  return (listing) => typicalOf(listing, fromRecords(recordOf(listing.propertyId)), undefined);
}

/** The typical days on market for every active listing at once, by listing id, for lists and counts. */
export function useTypicalDays(listings: readonly Listing[], records: readonly PropertyRecord[]): { typicalOf: (listing: Listing) => TypicalDays | null; isLoading: boolean } {
  const { isOn, getToken } = useAccountService();
  const fromRecords = useRecordMedian();
  const medianOf = (listing: Listing) => fromRecords(records.find((record) => record.id === listing.propertyId) ?? null);
  const ids = listings
    .filter((listing) => isOpenListing(listing) && listing.stage === "active" && listing.typicalDaysEntered === null && medianOf(listing) === null && records.some((record) => record.id === listing.propertyId && record.status === "synced"))
    .map((listing) => listing.propertyId)
    .sort();
  const { data, isLoading } = useSWR(isOn && ids.length > 0 ? ["agency:typical-days", ...ids] : null, async () => {
    // One that cannot be loaded is missing; it does not take the others with it.
    const answers = await Promise.all(ids.map((id) => getPropertyMarketData(getToken, id).then((market) => [id, market] as const, () => null)));
    return Object.fromEntries(answers.filter((answer): answer is readonly [string, PropertyMarketData] => answer !== null));
  });
  return { typicalOf: (listing) => typicalOf(listing, medianOf(listing), data?.[listing.propertyId]), isLoading };
}
