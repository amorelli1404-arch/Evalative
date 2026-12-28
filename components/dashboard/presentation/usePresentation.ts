"use client";

/**
 * components/dashboard/presentation/usePresentation.ts
 *
 * Everything the listing presentation is made of, for one listing: the
 * property, the client, the agency, the comparables and the figures looked up
 * around the property (lib/listingPresentation.ts turns them into the paper).
 */

import { useMemo, useState } from "react";
import type { ReportBranding } from "../../../lib/api/client";
import { useMarketIntelligence, usePropertyMarketData, useValuationReport } from "../../../lib/api/hooks";
import { buildListingPresentation, type PresentationDocument } from "../../../lib/listingPresentation";
import { sortListings, type Listing } from "../../../lib/listings";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { isSampleId } from "../../../lib/sampleAgency";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { datedSource, useListingMarket } from "../agency/useListingMarket";

/** The listing chosen elsewhere; without one, a presentation being prepared, then one marked ready, then the first listing. */
export function openListing(listings: readonly Listing[], chosenListingId: string | null): Listing | null {
  const sorted = sortListings(listings);
  return listings.find((listing) => listing.id === chosenListingId)
    ?? sorted.find((listing) => listing.presentation === "draft")
    ?? sorted.find((listing) => listing.presentation === "ready")
    ?? sorted[0]
    ?? null;
}

export interface PresentationState {
  report: PresentationDocument;
  /** The comparables are still on their way: there is nothing to read yet. */
  isLoading: boolean;
  /** The figures for the wider area are still on their way: a print now would miss them. */
  isLoadingArea: boolean;
  hasFailed: boolean;
  /** The comparables are there, but some figures for the wider area could not be loaded. */
  hasAreaFailed: boolean;
  retry: () => void;
  refreshDate: () => void;
  /** Nobody is named as the preparer, or no agency is. */
  missingIdentity: string[];
}

/** The looked-up figures around a property. Nothing is asked for one that was typed in. */
export function useAreaFigures(record: PropertyRecord | null) {
  const isSynced = record?.status === "synced";
  const id = record?.id ?? "";
  const listings = usePropertyMarketData(id, isSynced);
  const intelligence = useMarketIntelligence(id, isSynced);
  const valuation = useValuationReport(id, isSynced);
  const { marketData } = listings;
  const { marketIntelligence } = intelligence;
  const { valuationReport } = valuation;
  const market = useMemo(() => ({
    inventoryLevel: marketData?.market_velocity.estimated_inventory_level ?? null,
    mortgageRate: marketData?.mortgage_rate ?? null,
    statePrices: marketIntelligence?.price_trend ?? null,
    report: valuationReport ?? null,
  }), [marketData, marketIntelligence, valuationReport]);
  const area = [
    { ...listings, hasData: marketData !== undefined },
    { ...intelligence, hasData: marketIntelligence !== undefined },
    { ...valuation, hasData: valuationReport !== undefined },
  ];
  return {
    market,
    /** The supplier and the day it was asked. */
    source: datedSource(marketData),
    isLoading: area.some((source) => source.isLoading && source.error === undefined),
    hasFailed: isSynced && area.some((source) => source.error !== undefined && !source.hasData),
    retry: () => {
      // A failure here is not lost: it comes back through the hooks' own error values.
      void Promise.allSettled([listings.refresh(), intelligence.refresh(), valuation.refresh()]);
    },
  };
}

/** What the paper cannot name: nobody as the preparer, or no agency. */
export const missingIdentity = (branding: ReportBranding | null, agent: string): string[] => [
  ...(branding?.agency_name ? [] : ["agency name"]),
  ...(branding?.contact_name || agent !== "" ? [] : ["agent name"]),
];

export function usePresentation(listing: Listing, record: PropertyRecord): PresentationState {
  const { clients, isSample } = useAgency();
  const { branding } = useAgencyIdentity();
  const listingMarket = useListingMarket(listing, record);
  const area = useAreaFigures(record);
  const [generatedOn, setGeneratedOn] = useState(() => new Date());
  const { comparables, typical, source } = listingMarket;
  const { market } = area;
  const client = clients.find((entry) => entry.id === listing.clientId) ?? null;
  // A failed refresh keeps the comparables of the lookup before it, and the report still shows those.
  const hasFailed = listingMarket.hasFailed && !comparables.some((comp) => comp.source === "lookup");
  const report = useMemo(
    () => buildListingPresentation({ listing, property: record, client, branding, comparables, comparablesSource: source, typical, market, generatedOn, isSample: isSample || isSampleId(listing.propertyId) }),
    [listing, record, client, branding, comparables, source, typical, market, generatedOn, isSample],
  );
  return {
    report,
    isLoading: listingMarket.isLoading && !listingMarket.hasFailed,
    isLoadingArea: area.isLoading,
    hasFailed,
    hasAreaFailed: area.hasFailed && !hasFailed,
    retry: area.retry,
    refreshDate: () => setGeneratedOn(new Date()),
    missingIdentity: missingIdentity(branding, listing.agent),
  };
}
