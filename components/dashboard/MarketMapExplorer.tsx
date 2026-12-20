"use client";

/**
 * components/dashboard/MarketMapExplorer.tsx
 *
 * The market map with its listings beside it. Choosing a row highlights its
 * marker and brings it into view; clicking a marker highlights its row. The
 * list is every comparable sale and rental listing the sync returned,
 * nearest first (lib/mapListings.ts); one without coordinates is listed but
 * says it is not on the map.
 */

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import type { ComparableSale, RentalComparable } from "../../lib/api/client";
import { buildMapListings, filterMapListings, type ListingFilter, type MapListing } from "../../lib/mapListings";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { COLORS, FONT_FAMILY } from "./theme";
import { formatCurrency } from "./ui";
import { useRelevanceContext } from "./usePropertyData";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";

export const MAP_HEIGHT_PX = 440;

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

const KIND_COPY: Record<MapListing["kind"], { label: string; color: string; unit: string }> = {
  sale: { label: "For sale", color: COLORS.moss, unit: "" },
  rental: { label: "Rental", color: COLORS.ochre, unit: "/mo" },
};

const FILTERS: { key: ListingFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "sale", label: "For sale" },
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
}

export default function MarketMapExplorer({ subjectLatitude, subjectLongitude, saleComparables, rentalComparables }: MarketMapExplorerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<ListingFilter>("all");
  const listRef = useRef<HTMLUListElement>(null);

  const listings = buildMapListings(saleComparables, rentalComparables, useRelevanceContext());
  const shown = filterMapListings(listings, filter);
  const showSales = filter !== "rental";
  const showRentals = filter !== "sale";

  const handleMarkerSelect = (id: string) => {
    setSelectedId(id);
    // The row may be scrolled out of the list's own frame; bring it in without moving the page.
    window.requestAnimationFrame(() => {
      const list = listRef.current;
      const row = list?.querySelector<HTMLElement>(`[data-listing-id="${id}"]`);
      // The list is the rows' offset parent (it is position: relative), so offsetTop is already measured from it.
      if (list && row) list.scrollTo({ top: row.offsetTop - 8, behavior: scrollBehaviorFor(prefersReducedMotion()) });
    });
  };
  const handleFilter = (next: ListingFilter) => {
    setFilter(next);
    if (selectedId !== null && next !== "all" && !selectedId.startsWith(next)) setSelectedId(null);
  };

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
          onSelect={handleMarkerSelect}
        />
      </div>

      <div className="lg:col-span-5 flex flex-col min-w-0" style={{ maxHeight: MAP_HEIGHT_PX }}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
          <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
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
                  onClick={() => handleFilter(option.key)}
                  className="px-2.5 py-1 text-xs transition-colors"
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
              const isSelected = listing.id === selectedId;
              const isMappable = listing.position !== null;
              return (
                <li key={listing.id} data-listing-id={listing.id} style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(isSelected ? null : listing.id)}
                    disabled={!isMappable}
                    aria-pressed={isMappable ? isSelected : undefined}
                    className="ws-row w-full text-left grid grid-cols-12 gap-x-3 gap-y-0.5 py-3 px-2 disabled:cursor-default"
                    style={{ backgroundColor: isSelected ? COLORS.raised : undefined, boxShadow: isSelected ? `inset 2px 0 0 ${kind.color}` : "none" }}
                  >
                    <span className="col-span-8 text-sm truncate" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{listing.address}</span>
                    <span className="col-span-4 text-right text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: listing.amount !== null ? COLORS.ink : COLORS.inkFaint }}>
                      {listing.amount !== null ? `${formatCurrency(listing.amount)}${kind.unit}` : "—"}
                    </span>
                    <span className="col-span-12 flex flex-wrap items-center gap-x-2 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                      <span aria-hidden="true" className="inline-block rounded-full" style={{ width: 6, height: 6, backgroundColor: kind.color }} />
                      <span style={{ color: kind.color }}>{kind.label}</span>
                      <span>{describe(listing)}</span>
                      {listing.amountPerSqft !== null && (
                        <span className="tabular-nums">
                          ${listing.kind === "sale" ? Math.round(listing.amountPerSqft) : listing.amountPerSqft.toFixed(2)}/sq ft
                        </span>
                      )}
                      {!isMappable && <span style={{ color: COLORS.ochre }}>Not on the map: no coordinates returned</span>}
                    </span>
                    {isSelected && listing.relevance && (
                      <span className="col-span-12 text-[11px] leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                        {listing.relevance.summary}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
