"use client";

/**
 * components/dashboard/MarketMapExplorer.tsx
 *
 * The market map with its listings beside it. Choosing a row or a marker
 * highlights the marker, brings it into view and opens the listing's detail
 * in place of the list; "Back to listings" returns to its row. The list is
 * every comparable sale and rental listing the sync returned,
 * nearest first (lib/mapListings.ts); one without coordinates is listed but
 * says it is not on the map.
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { ComparableSale, RentalComparable } from "../../lib/api/client";
import { buildMapListings, filterMapListings, listingsKey, type ListingFilter, type MapListing } from "../../lib/mapListings";
import ListingDetail, { KIND_COPY, formatPerSqft } from "./ListingDetail";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { COLORS, FONT_FAMILY } from "./theme";
import { formatCurrency } from "./ui";
import { useRelevanceContext } from "./usePropertyData";

export const MAP_HEIGHT_PX = 440;
/** The marker in the middle of a demo map is a city center, not anyone's home. */
export const DEMO_SUBJECT_LABEL = "Demo location";

// Leaflet reads `window` at module load -- must never run during SSR.
// Exported so the valuation view's comparables use the same lazily loaded map.
export const LazyComparableSalesMap = dynamic(() => import("./ComparableSalesMap"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center" style={{ height: MAP_HEIGHT_PX, backgroundColor: COLORS.slateSoft }}>
      <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Loading map…</span>
    </div>
  ),
});

const FILTERS: { key: ListingFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "sale", label: "Sale listings" },
  { key: "rental", label: "Rentals" },
];

function describe(listing: MapListing): string {
  const parts = [
    listing.bedrooms !== null ? `${listing.bedrooms} bd` : null,
    listing.bathrooms !== null ? `${listing.bathrooms} ba` : null,
    listing.sqft !== null ? `${listing.sqft.toLocaleString("en-US")} sq ft` : null,
    listing.distanceMiles !== null ? `${listing.distanceMiles.toFixed(1)} mi away` : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(" · ") : "No details returned";
}

interface MarketMapExplorerProps {
  subjectLatitude: number;
  subjectLongitude: number;
  saleComparables: ComparableSale[];
  rentalComparables: RentalComparable[];
  isDemo: boolean;
}

export default function MarketMapExplorer({ subjectLatitude, subjectLongitude, saleComparables, rentalComparables, isDemo }: MarketMapExplorerProps) {
  // Ids are positions in the returned list, so the choice only counts for the listings it was made from.
  const [selection, setSelection] = useState<{ id: string; key: string } | null>(null);
  const [filter, setFilter] = useState<ListingFilter>("all");
  const listRef = useRef<HTMLUListElement>(null);
  const returnToRef = useRef<string | null>(null);

  const listings = buildMapListings(saleComparables, rentalComparables, useRelevanceContext());
  const key = listingsKey(listings);
  const selected = selection?.key === key ? listings.find((listing) => listing.id === selection.id) ?? null : null;
  const selectedId = selected?.id ?? null;
  const shown = filterMapListings(listings, filter);
  const showSales = filter !== "rental";
  const showRentals = filter !== "sale";

  const handleSelect = (id: string) => setSelection({ id, key });
  const handleBack = () => {
    returnToRef.current = selectedId;
    setSelection(null);
  };

  // Back in the list, put the reader on the row they came from.
  useEffect(() => {
    if (selectedId !== null || returnToRef.current === null) return;
    const row = listRef.current?.querySelector<HTMLElement>(`[data-listing-id="${returnToRef.current}"]`);
    returnToRef.current = null;
    row?.scrollIntoView({ block: "nearest" });
    row?.querySelector("button")?.focus({ preventScroll: true });
  }, [selectedId]);

  return (
    <div className="grid lg:grid-cols-12 gap-6 lg:gap-8">
      <div className="lg:col-span-7">
        <LazyComparableSalesMap
          subjectLatitude={subjectLatitude}
          subjectLongitude={subjectLongitude}
          saleComparables={showSales ? saleComparables : []}
          rentalComparables={showRentals ? rentalComparables : []}
          height={MAP_HEIGHT_PX}
          selectedId={selectedId}
          onSelect={handleSelect}
          subjectLabel={isDemo ? DEMO_SUBJECT_LABEL : undefined}
        />
      </div>

      {selected ? (
        <div className="lg:col-span-5 min-w-0">
          <ListingDetail key={selected.id} listing={selected} listings={listings} isDemo={isDemo} onBack={handleBack} />
        </div>
      ) : (
        <div className="lg:col-span-5 flex flex-col min-w-0" style={{ maxHeight: MAP_HEIGHT_PX }}>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
            <span role="status" className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {shown.length} listing{shown.length === 1 ? "" : "s"} · nearest first
            </span>
            <div role="radiogroup" onKeyDown={handleRadioKeys} aria-label="Show listings" className="flex gap-1">
              {FILTERS.map((option, index) => {
                const isActive = option.key === filter;
                return (
                  <button
                    key={option.key}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    tabIndex={radioTabIndex(isActive, index, true)}
                    onClick={() => setFilter(option.key)}
                    className="px-2.5 py-1 text-[13px] transition-colors"
                    style={{ fontFamily: FONT_FAMILY.body, color: isActive ? COLORS.canvas : COLORS.inkMuted, backgroundColor: isActive ? COLORS.ink : "transparent", border: `1px solid ${isActive ? COLORS.ink : COLORS.hairline}` }}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {shown.length === 0 ? (
            <p className="py-6 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>No listings of this kind were returned for this address.</p>
          ) : (
            <ul ref={listRef} className="ws-scroll overflow-y-auto relative" aria-label="Listings near this address">
              {shown.map((listing) => {
                const kind = KIND_COPY[listing.kind];
                const isMappable = listing.position !== null;
                return (
                  <li key={listing.id} data-listing-id={listing.id} style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
                    <button
                      type="button"
                      onClick={() => handleSelect(listing.id)}
                      className="ws-row w-full text-left grid grid-cols-12 gap-x-3 gap-y-0.5 py-3 px-2"
                    >
                      <span className="col-span-8 text-sm truncate" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{listing.address}</span>
                      <span className="col-span-4 text-right text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: listing.amount !== null ? COLORS.ink : COLORS.inkFaint }}>
                        {listing.amount !== null ? `${formatCurrency(listing.amount)}${kind.unit}` : "—"}
                      </span>
                      <span className="col-span-12 flex flex-wrap items-center gap-x-2 text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                        <span aria-hidden="true" className="inline-block rounded-full" style={{ width: 6, height: 6, backgroundColor: kind.color }} />
                        <span style={{ color: kind.color }}>{kind.label}</span>
                        <span>{describe(listing)}</span>
                        {listing.amountPerSqft !== null && (
                          <span className="tabular-nums">
                            {formatPerSqft(listing.kind, listing.amountPerSqft)}
                          </span>
                        )}
                        {!isMappable && <span style={{ color: COLORS.ochre }}>Not on the map: no coordinates returned</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
